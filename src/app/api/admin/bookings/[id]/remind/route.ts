import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { BookingStatus } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "@/lib/db/prisma";
import { isSameOriginRequest, requireAdminSession } from "@/lib/auth/admin-auth";
import { recordAuditLog } from "@/lib/db/audit";
import { SALON_CONFIG } from "@/lib/config/salon";
import { buildBookingEmailHtml, sendLoggedEmail } from "@/lib/email/notifications";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: { customer: true, staff: true, items: true },
  });

  if (!booking) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  }

  if (booking.status !== BookingStatus.CONFIRMED) {
    return NextResponse.json(
      { error: "Reminders can only be sent for accepted (Booked) appointments." },
      { status: 409 }
    );
  }

  const tz = SALON_CONFIG.timezone;
  const dateTimeLabel = `${formatInTimeZone(
    booking.startTime,
    tz,
    "EEE, MMM d, yyyy 'at' h:mm a"
  )} – ${formatInTimeZone(booking.endTime, tz, "h:mm a")} (${booking.totalDurationMinutes} min)`;

  const emailSent = await sendLoggedEmail({
    to: booking.customer.email,
    template: "booking_reminder_manual",
    subject: `Reminder: Your appointment (${booking.reference}) · ${SALON_CONFIG.name}`,
    relatedBookingId: booking.id,
    html: buildBookingEmailHtml({
      heading: "Friendly appointment reminder",
      intro: `We look forward to seeing you soon at ${SALON_CONFIG.name}. Please arrive a few minutes early. To make any change, call us at ${SALON_CONFIG.phone.display}.`,
      reference: booking.reference,
      servicesLabel: booking.items.map((i) => i.serviceNameSnapshot).join(" + "),
      dateTimeLabel,
      staffLabel: booking.staff?.name || "MK Salon & Spa",
    }),
  });

  await recordAuditLog({
    actorUserId: admin.id,
    actorEmail: admin.email,
    action: "BOOKING_REMINDER_SENT",
    entityType: "Booking",
    entityId: booking.id,
    after: { emailSent, recipient: booking.customer.email },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/appointments");

  if (!emailSent) {
    return NextResponse.json(
      {
        ok: false,
        emailSent: false,
        error: "Reminder email could not be sent — check GMAIL_USER and GMAIL_APP_PASSWORD in Vercel.",
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    emailSent: true,
    remindedAtIso: new Date().toISOString(),
  });
}
