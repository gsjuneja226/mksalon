import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { BookingStatus } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getCurrentCustomer } from "@/lib/auth/customer-session";
import { getDayAvailabilityFromDb } from "@/lib/availability/loader";
import { SALON_CONFIG } from "@/lib/config/salon";
import {
  buildBookingEmailHtml,
  notifyNextWaitlistCustomer,
  sendLoggedEmail,
} from "@/lib/email/notifications";

const manageActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CANCEL"),
    token: z.string().optional(),
  }),
  z.object({
    action: z.literal("RESCHEDULE"),
    startTimeIso: z.string().datetime(),
    token: z.string().optional(),
  }),
  z.object({
    action: z.literal("ACCEPT_PROPOSAL"),
    token: z.string().optional(),
  }),
]);

async function authorizeBookingAccess(bookingId: string, token?: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { customer: true, staff: true, items: true },
  });
  if (!booking) return null;

  if (token && booking.manageTokenHash) {
    const hash = crypto.createHash("sha256").update(token).digest("hex");
    if (hash === booking.manageTokenHash) return booking;
  }

  const customer = await getCurrentCustomer();
  if (customer && customer.id === booking.customerId) {
    return booking;
  }

  return null;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const parsed = manageActionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const booking = await authorizeBookingAccess(id, parsed.data.token);
  if (!booking) {
    return NextResponse.json({ error: "Unauthorized or booking not found" }, { status: 403 });
  }

  const settings = await prisma.setting.findMany();
  const settingMap = new Map(settings.map((s) => [s.key, s.value]));
  const cancelHours = Number(settingMap.get("cancellationHours") || "24");
  const maxReschedules = Number(settingMap.get("maxReschedules") || "2");
  const tz = settingMap.get("salonTimezone") || SALON_CONFIG.timezone;

  const hoursUntilStart =
    (booking.startTime.getTime() - Date.now()) / (1000 * 60 * 60);

  if (parsed.data.action === "CANCEL") {
    const lateCancel = hoursUntilStart < cancelHours;

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        status: BookingStatus.CANCELLED_BY_CUSTOMER,
        lateCancel,
      },
    });

    const dateStr = formatInTimeZone(booking.startTime, tz, "yyyy-MM-dd");
    await notifyNextWaitlistCustomer(new Date(`${dateStr}T00:00:00.000Z`)).catch(
      () => {}
    );

    await sendLoggedEmail({
      to: booking.customer.email,
      template: "booking_cancelled",
      subject: `Appointment cancelled (${booking.reference}) · ${SALON_CONFIG.name}`,
      relatedBookingId: booking.id,
      html: buildBookingEmailHtml({
        heading: "Appointment cancelled",
        intro: lateCancel
          ? "Your appointment has been cancelled. Because this was within 24 hours of the scheduled time, it has been noted as a late cancellation."
          : "Your appointment has been cancelled.",
        reference: booking.reference,
        servicesLabel: booking.items.map((i) => i.serviceNameSnapshot).join(" + "),
        dateTimeLabel: formatInTimeZone(
          booking.startTime,
          tz,
          "EEE, MMM d, yyyy 'at' h:mm a"
        ),
        staffLabel: booking.staff?.name || "Available specialist",
      }),
    });

    return NextResponse.json({ ok: true, booking: updated, lateCancel });
  }

  if (parsed.data.action === "RESCHEDULE") {
    if (booking.rescheduleCount >= maxReschedules) {
      return NextResponse.json(
        { error: `Maximum ${maxReschedules} online reschedules reached. Please call the salon.` },
        { status: 400 }
      );
    }

    if (hoursUntilStart < cancelHours) {
      return NextResponse.json(
        { error: `Online rescheduling closes ${cancelHours} hours before your appointment. Please call the salon.` },
        { status: 400 }
      );
    }

    const newStart = new Date(parsed.data.startTimeIso);
    const dateStr = formatInTimeZone(newStart, tz, "yyyy-MM-dd");
    const serviceIds = booking.items.map((i) => i.serviceId);

    const availability = await getDayAvailabilityFromDb({
      dateStr,
      serviceIds,
      staffId: booking.staffId,
    });
    const matched = availability.slots.find(
      (s) => new Date(s.startTimeIso).getTime() === newStart.getTime()
    );

    if (!matched) {
      return NextResponse.json(
        { error: "Selected time is no longer available. Please choose another slot." },
        { status: 409 }
      );
    }

    const newEnd = new Date(
      newStart.getTime() + booking.totalDurationMinutes * 60 * 1000
    );

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        startTime: newStart,
        endTime: newEnd,
        staffId: matched.staffId,
        rescheduleCount: booking.rescheduleCount + 1,
        status: BookingStatus.CONFIRMED,
      },
    });

    return NextResponse.json({ ok: true, booking: updated });
  }

  if (parsed.data.action === "ACCEPT_PROPOSAL") {
    if (
      booking.status !== BookingStatus.RESCHEDULE_PROPOSED ||
      !booking.proposedStartTime ||
      !booking.proposedEndTime
    ) {
      return NextResponse.json({ error: "No proposed time to accept" }, { status: 400 });
    }

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        startTime: booking.proposedStartTime,
        endTime: booking.proposedEndTime,
        proposedStartTime: null,
        proposedEndTime: null,
        status: BookingStatus.CONFIRMED,
      },
    });

    return NextResponse.json({ ok: true, booking: updated });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
