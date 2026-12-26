import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { BookingStatus } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { isSameOriginRequest, requireAdminSession } from "@/lib/auth/admin-auth";
import { recordAuditLog } from "@/lib/db/audit";
import { SALON_CONFIG } from "@/lib/config/salon";
import {
  ACTIVE_BOOKING_STATUSES,
  OVERLAP_LOOKBACK_MS,
  getBookingBufferMinutes,
  getEffectiveEndTime,
  intervalsOverlap,
} from "@/lib/availability/overlap";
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
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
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
  let emailSent: boolean | null = null;

  // Validate state transitions to prevent accidental double-actions or double strikes
  if (action === "APPROVE" || action === "DECLINE") {
    if (booking.status !== BookingStatus.PENDING_APPROVAL) {
      return NextResponse.json(
        { error: `Cannot ${action.toLowerCase()} a booking that is already ${booking.status.replace(/_/g, " ")}.` },
        { status: 409 }
      );
    }
    if (action === "APPROVE" && booking.startTime < new Date()) {
      return NextResponse.json(
        { error: "This appointment start date and time has already passed in Ohio time." },
        { status: 409 }
      );
    }
  }
  if (action === "COMPLETE" || action === "NO_SHOW") {
    if (booking.status !== BookingStatus.CONFIRMED) {
      return NextResponse.json(
        { error: `Only booked appointments can be marked ${action === "NO_SHOW" ? "no-show" : "completed"}.` },
        { status: 409 }
      );
    }
  }
  if (action === "CANCEL") {
    if (
      booking.status !== BookingStatus.CONFIRMED &&
      booking.status !== BookingStatus.PENDING_APPROVAL
    ) {
      return NextResponse.json(
        { error: `This booking is already ${booking.status.replace(/_/g, " ")}.` },
        { status: 409 }
      );
    }
  }

  if (action === "APPROVE") {
    updated = await prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CONFIRMED, pendingExpiresAt: null },
      include: { customer: true, staff: true, items: true },
    });
    emailSent = await sendLoggedEmail({
      to: updated.customer.email,
      template: "booking_approved",
      subject: `Booked! Your appointment (${updated.reference}) · ${SALON_CONFIG.name}`,
      relatedBookingId: updated.id,
      html: buildBookingEmailHtml({
        heading: "Your appointment is booked",
        intro: "Great news — your requested time has been approved by the salon.",
        reference: updated.reference,
        servicesLabel: updated.items.map((i) => i.serviceNameSnapshot).join(" + "),
        dateTimeLabel: `${formatInTimeZone(updated.startTime, tz, "EEE, MMM d, yyyy 'at' h:mm a")} – ${formatInTimeZone(updated.endTime, tz, "h:mm a")} (${updated.totalDurationMinutes} min)`,
        staffLabel: updated.staff?.name || "MK Salon & Spa",
      }),
    });
  } else if (action === "DECLINE") {
    updated = await prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.DECLINED, internalNotes: reason?.trim() || null },
      include: { customer: true, staff: true, items: true },
    });
    emailSent = await sendLoggedEmail({
      to: updated.customer.email,
      template: "booking_declined",
      subject: `Request rejected (${updated.reference}) · ${SALON_CONFIG.name}`,
      relatedBookingId: updated.id,
      html: buildBookingEmailHtml({
        heading: "Your booking request was declined",
        intro: reason?.trim() || "We could not accommodate that time. Please pick another time online or call us.",
        reference: updated.reference,
        servicesLabel: updated.items.map((i) => i.serviceNameSnapshot).join(" + "),
        dateTimeLabel: formatInTimeZone(updated.startTime, tz, "EEE, MMM d, yyyy 'at' h:mm a"),
        staffLabel: updated.staff?.name || "MK Salon & Spa",
      }),
    });
  } else if (action === "PROPOSE_TIME" && proposedStartTimeIso) {
    const propStart = new Date(proposedStartTimeIso);
    const propEnd = new Date(propStart.getTime() + booking.totalDurationMinutes * 60 * 1000);
    const propBuffer = getBookingBufferMinutes(booking.items);
    const propEffectiveEnd = getEffectiveEndTime(propEnd, propBuffer);
    const lookbackStart = new Date(propStart.getTime() - OVERLAP_LOOKBACK_MS);

    const capacityRule = await prisma.capacityRule.findFirst({
      where: { active: true },
      select: { maxConcurrentStore: true, maxConcurrentPerSlot: true },
    });
    const maxConcurrent = Math.min(
      capacityRule?.maxConcurrentStore ?? 4,
      capacityRule?.maxConcurrentPerSlot ?? 4
    );

    const candidates = await prisma.booking.findMany({
      where: {
        id: { not: id },
        status: { in: ACTIVE_BOOKING_STATUSES },
        startTime: { lt: propEffectiveEnd },
        endTime: { gt: lookbackStart },
      },
      select: {
        staffId: true,
        startTime: true,
        endTime: true,
        items: { select: { bufferMinutesSnapshot: true } },
      },
    });
    const overlapping = candidates.filter((b) =>
      intervalsOverlap(
        b.startTime,
        getEffectiveEndTime(b.endTime, getBookingBufferMinutes(b.items)),
        propStart,
        propEffectiveEnd
      )
    );
    if (
      overlapping.length >= maxConcurrent ||
      (booking.staffId && overlapping.some((b) => b.staffId === booking.staffId))
    ) {
      return NextResponse.json(
        { error: "That proposed time overlaps an existing appointment (including buffer time)." },
        { status: 409 }
      );
    }

    updated = await prisma.booking.update({
      where: { id },
      data: {
        status: BookingStatus.RESCHEDULE_PROPOSED,
        proposedStartTime: propStart,
        proposedEndTime: propEnd,
        pendingExpiresAt: propStart,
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
    updated = await prisma.$transaction(async (tx) => {
      const u = await tx.booking.update({
        where: { id },
        data: { status: BookingStatus.NO_SHOW },
        include: { customer: true, staff: true, items: true },
      });
      await tx.customer.update({
        where: { id: booking.customerId },
        data: { strikes: { increment: 1 } },
      });
      return u;
    });
  } else if (action === "CANCEL") {
    updated = await prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CANCELLED_BY_ADMIN, internalNotes: reason?.trim() || null },
      include: { customer: true, staff: true, items: true },
    });
    const dateStr = formatInTimeZone(booking.startTime, tz, "yyyy-MM-dd");
    await notifyNextWaitlistCustomer(new Date(`${dateStr}T00:00:00.000Z`)).catch(() => {});
    emailSent = await sendLoggedEmail({
      to: updated.customer.email,
      template: "booking_cancelled_admin",
      subject: `Appointment cancelled (${updated.reference}) · ${SALON_CONFIG.name}`,
      relatedBookingId: updated.id,
      html: buildBookingEmailHtml({
        heading: "Your appointment was cancelled",
        intro: reason?.trim() || "Please call the salon or request a new time online.",
        reference: updated.reference,
        servicesLabel: updated.items.map((i) => i.serviceNameSnapshot).join(" + "),
        dateTimeLabel: formatInTimeZone(updated.startTime, tz, "EEE, MMM d, yyyy 'at' h:mm a"),
        staffLabel: updated.staff?.name || "MK Salon & Spa",
      }),
    });
  } else if (action === "RESCHEDULE" && newStartTimeIso) {
    const newStart = new Date(newStartTimeIso);
    const newEnd = new Date(newStart.getTime() + booking.totalDurationMinutes * 60 * 1000);
    const targetStaffId = newStaffId || booking.staffId;
    const bufferMinutes = getBookingBufferMinutes(booking.items);
    const newEffectiveEnd = getEffectiveEndTime(newEnd, bufferMinutes);
    const lookbackStart = new Date(newStart.getTime() - OVERLAP_LOOKBACK_MS);

    const capacityRule = await prisma.capacityRule.findFirst({
      where: { active: true },
      select: { maxConcurrentStore: true, maxConcurrentPerSlot: true },
    });
    const maxConcurrent = Math.min(
      capacityRule?.maxConcurrentStore ?? 4,
      capacityRule?.maxConcurrentPerSlot ?? 4
    );

    const candidates = await prisma.booking.findMany({
      where: {
        id: { not: id },
        status: { in: ACTIVE_BOOKING_STATUSES },
        startTime: { lt: newEffectiveEnd },
        endTime: { gt: lookbackStart },
      },
      select: {
        staffId: true,
        startTime: true,
        endTime: true,
        items: { select: { bufferMinutesSnapshot: true } },
      },
    });
    const overlapping = candidates.filter((b) =>
      intervalsOverlap(
        b.startTime,
        getEffectiveEndTime(b.endTime, getBookingBufferMinutes(b.items)),
        newStart,
        newEffectiveEnd
      )
    );
    if (
      overlapping.length >= maxConcurrent ||
      (targetStaffId && overlapping.some((b) => b.staffId === targetStaffId))
    ) {
      return NextResponse.json(
        { error: "That rescheduled time overlaps an existing appointment (including buffer time)." },
        { status: 409 }
      );
    }

    updated = await prisma.booking.update({
      where: { id },
      data: {
        startTime: newStart,
        endTime: newEnd,
        staffId: targetStaffId,
        status: BookingStatus.CONFIRMED,
        pendingExpiresAt: null,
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

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/appointments");
  revalidatePath("/account");

  return NextResponse.json({ ok: true, booking: updated, emailSent });
  } catch (err) {
    console.error("Update booking error:", err);
    return NextResponse.json(
      { error: "Unable to update appointment right now. Please try again." },
      { status: 500 }
    );
  }
}
