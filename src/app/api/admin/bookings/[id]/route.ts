import { NextRequest, NextResponse } from "next/server";
import { BookingStatus } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireAdminSession } from "@/lib/auth/admin-auth";
import { recordAuditLog } from "@/lib/db/audit";
import { SALON_CONFIG } from "@/lib/config/salon";
import {
  buildBookingEmailHtml,
  notifyNextWaitlistCustomer,
  sendLoggedEmail,
} from "@/lib/email/notifications";

const actionSchema = z.object({
  action: z.enum([
    "APPROVE",
    "DECLINE",
    "PROPOSE_TIME",
    "COMPLETE",
    "NO_SHOW",
    "CANCEL",
    "RESCHEDULE",
  ]),
  reason: z.string().max(300).optional(),
  proposedStartTimeIso: z.string().datetime().optional(),
  newStartTimeIso: z.string().datetime().optional(),
  newStaffId: z.string().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: { customer: true, staff: true, items: true },
  });

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  if (admin.role === "STAFF" && booking.staffId !== admin.staffId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const { action, reason, proposedStartTimeIso, newStartTimeIso, newStaffId } = parsed.data;
  const tz = SALON_CONFIG.timezone;
  let updated = booking;

  if (action === "APPROVE") {
    updated = await prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CONFIRMED, pendingExpiresAt: null },
      include: { customer: true, staff: true, items: true },
    });
    await sendLoggedEmail({
      to: updated.customer.email,
      template: "booking_approved",
      subject: `Appointment approved (${updated.reference}) · ${SALON_CONFIG.name}`,
      relatedBookingId: updated.id,
      html: buildBookingEmailHtml({
        heading: "Your appointment is confirmed",
        intro: "Great news — your requested time has been approved.",
        reference: updated.reference,
        servicesLabel: updated.items.map((i) => i.serviceNameSnapshot).join(" + "),
        dateTimeLabel: formatInTimeZone(updated.startTime, tz, "EEE, MMM d, yyyy 'at' h:mm a"),
        staffLabel: updated.staff?.name || "Available specialist",
      }),
    });
  } else if (action === "DECLINE") {
    updated = await prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.DECLINED, internalNotes: reason || null },
      include: { customer: true, staff: true, items: true },
    });
    await sendLoggedEmail({
      to: updated.customer.email,
      template: "booking_declined",
      subject: `Update on your booking request (${updated.reference}) · ${SALON_CONFIG.name}`,
      relatedBookingId: updated.id,
      html: buildBookingEmailHtml({
        heading: "We could not accommodate that time",
        intro: reason || "Please select another open time online or call us.",
        reference: updated.reference,
        servicesLabel: updated.items.map((i) => i.serviceNameSnapshot).join(" + "),
        dateTimeLabel: formatInTimeZone(updated.startTime, tz, "EEE, MMM d, yyyy 'at' h:mm a"),
        staffLabel: updated.staff?.name || "Available specialist",
      }),
    });
  } else if (action === "PROPOSE_TIME" && proposedStartTimeIso) {
    const propStart = new Date(proposedStartTimeIso);
    const propEnd = new Date(propStart.getTime() + booking.totalDurationMinutes * 60 * 1000);
    updated = await prisma.booking.update({
      where: { id },
      data: {
        status: BookingStatus.RESCHEDULE_PROPOSED,
        proposedStartTime: propStart,
        proposedEndTime: propEnd,
      },
      include: { customer: true, staff: true, items: true },
    });
  } else if (action === "COMPLETE") {
    updated = await prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.COMPLETED },
      include: { customer: true, staff: true, items: true },
    });
  } else if (action === "NO_SHOW") {
    updated = await prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.NO_SHOW },
      include: { customer: true, staff: true, items: true },
    });
    await prisma.customer.update({
      where: { id: booking.customerId },
      data: { strikes: { increment: 1 } },
    });
  } else if (action === "CANCEL") {
    updated = await prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CANCELLED_BY_ADMIN, internalNotes: reason || null },
      include: { customer: true, staff: true, items: true },
    });
    const dateStr = formatInTimeZone(booking.startTime, tz, "yyyy-MM-dd");
    await notifyNextWaitlistCustomer(new Date(`${dateStr}T00:00:00.000Z`)).catch(() => {});
  } else if (action === "RESCHEDULE" && newStartTimeIso) {
    const newStart = new Date(newStartTimeIso);
    const newEnd = new Date(newStart.getTime() + booking.totalDurationMinutes * 60 * 1000);
    updated = await prisma.booking.update({
      where: { id },
      data: {
        startTime: newStart,
        endTime: newEnd,
        staffId: newStaffId || booking.staffId,
        status: BookingStatus.CONFIRMED,
      },
      include: { customer: true, staff: true, items: true },
    });
  }

  await recordAuditLog({
    actorUserId: admin.id,
    actorEmail: admin.email,
    action: `BOOKING_${action}`,
    entityType: "Booking",
    entityId: id,
    before: { status: booking.status, startTime: booking.startTime },
    after: { status: updated.status, startTime: updated.startTime },
  });

  return NextResponse.json({ ok: true, booking: updated });
}
