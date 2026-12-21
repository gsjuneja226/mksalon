import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { BookingSource, BookingStatus, OtpPurpose, Prisma } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getCurrentCustomer, isClerkCustomerSession } from "@/lib/auth/customer-session";
import { hashBookingDraft, verifyEmailOtp } from "@/lib/security/otp";
import { getDayAvailabilityFromDb } from "@/lib/availability/loader";
import { SALON_CONFIG } from "@/lib/config/salon";
import { buildBookingEmailHtml, sendLoggedEmail } from "@/lib/email/notifications";

const createBookingSchema = z.object({
  serviceIds: z.array(z.string().min(1)).min(1, "Select at least one service"),
  staffId: z.string().nullable(),
  startTimeIso: z.string().datetime(),
  notes: z.string().max(600).optional(),
  otpCode: z.string().trim().min(1).max(32).optional(),
  idempotencyKey: z.string().min(8).max(120),
});

function generateReference(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomInt(1000, 9999);
  return `MK-${year}-${suffix}`;
}

export async function POST(req: NextRequest) {
  try {
    const customer = await getCurrentCustomer();
    if (!customer) {
      return NextResponse.json(
        { error: "Please sign in with your email before confirming." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = createBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid booking request" },
        { status: 400 }
      );
    }

    const { serviceIds, staffId, startTimeIso, notes, otpCode, idempotencyKey } = parsed.data;

    // Idempotency check (prevents double-click duplicates)
    const existingByKey = await prisma.booking.findUnique({
      where: { idempotencyKey },
      include: { staff: true, items: true },
    });
    if (existingByKey) {
      return NextResponse.json({ ok: true, booking: existingByKey });
    }

    // Load policy settings
    const settings = await prisma.setting.findMany();
    const settingMap = new Map(settings.map((s) => [s.key, s.value]));
    const maxStrikes = Number(settingMap.get("maxNoShowStrikes") || "3");
    const maxActive = Number(settingMap.get("maxActiveBookingsPerCustomer") || "3");
    const maxPerDay = Number(settingMap.get("maxBookingsPerCustomerPerDay") || "2");
    const globalApprovalMode = settingMap.get("approvalMode") || "MANUAL";
    const pendingExpiryHours = Number(settingMap.get("pendingExpiryHours") || "12");
    const tz = settingMap.get("salonTimezone") || SALON_CONFIG.timezone;

    if (customer.blocked || customer.strikes >= maxStrikes) {
      return NextResponse.json(
        {
          error: `Please call the salon at ${SALON_CONFIG.phone.display} to book your appointment.`,
          blocked: true,
        },
        { status: 403 }
      );
    }

    // Verify per-booking OTP unless customer is authenticated via Clerk
    const clerkVerified = await isClerkCustomerSession();
    if (!clerkVerified) {
      if (!otpCode || otpCode.length !== 6) {
        return NextResponse.json(
          { error: "Enter the 6-digit booking verification code" },
          { status: 400 }
        );
      }
      const draftHash = hashBookingDraft({ serviceIds, staffId, startTimeIso });
      const otpResult = await verifyEmailOtp({
        email: customer.email,
        code: otpCode,
        purpose: OtpPurpose.BOOKING,
        bookingDraftHash: draftHash,
      });

      if (!otpResult.ok) {
        return NextResponse.json({ error: otpResult.error }, { status: 400 });
      }
    }

    const services = await prisma.service.findMany({
      where: { id: { in: serviceIds }, active: true },
    });

    if (services.length !== serviceIds.length) {
      return NextResponse.json(
        { error: "One or more selected services are no longer available." },
        { status: 400 }
      );
    }

    const startTime = new Date(startTimeIso);
    const maxAdvanceMs = Number(settingMap.get("maxAdvanceHours") || "24") * 60 * 60 * 1000;
    if (startTime.getTime() > Date.now() + maxAdvanceMs) {
      return NextResponse.json(
        { error: "Bookings are accepted within the next 24 hours only." },
        { status: 400 }
      );
    }

    const totalDurationMinutes = services.reduce((s, x) => s + x.durationMinutes, 0);
    const totalPriceCents = services.reduce((s, x) => s + x.priceCents, 0);
    const endTime = new Date(startTime.getTime() + totalDurationMinutes * 60 * 1000);
    const dateStr = formatInTimeZone(startTime, tz, "yyyy-MM-dd");
    const weekdayNum = Number(formatInTimeZone(startTime, tz, "i")); // 1=Mon .. 7=Sun
    if (weekdayNum === 7) {
      return NextResponse.json(
        { error: "The salon is closed on Sundays." },
        { status: 400 }
      );
    }

    // Determine approval mode (per-service override > global)
    const requiresManual =
      services.some((s) => s.approvalMode === "MANUAL") ||
      (globalApprovalMode === "MANUAL" &&
        !services.every((s) => s.approvalMode === "AUTO"));

    const bookingStatus = requiresManual
      ? BookingStatus.PENDING_APPROVAL
      : BookingStatus.CONFIRMED;

    const pendingExpiresAt = requiresManual
      ? new Date(Date.now() + pendingExpiryHours * 60 * 60 * 1000)
      : null;

    // Serializable transaction with re-check of availability & customer limits
    const created = await prisma.$transaction(
      async (tx) => {
        const activeStatuses: BookingStatus[] = [
          BookingStatus.CONFIRMED,
          BookingStatus.PENDING_APPROVAL,
          BookingStatus.RESCHEDULE_PROPOSED,
        ];

        const customerActiveCount = await tx.booking.count({
          where: {
            customerId: customer.id,
            status: { in: activeStatuses },
            startTime: { gte: new Date() },
          },
        });
        if (customerActiveCount >= maxActive) {
          throw new Error("MAX_ACTIVE_BOOKINGS");
        }

        const customerOverlap = await tx.booking.findFirst({
          where: {
            customerId: customer.id,
            status: { in: activeStatuses },
            startTime: { lt: endTime },
            endTime: { gt: startTime },
          },
        });
        if (customerOverlap) {
          throw new Error("CUSTOMER_OVERLAP");
        }

        const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
        const dayEnd = new Date(`${dateStr}T23:59:59.999Z`);
        const sameDayCount = await tx.booking.count({
          where: {
            customerId: customer.id,
            status: { in: activeStatuses },
            startTime: { gte: dayStart, lte: dayEnd },
          },
        });
        if (sameDayCount >= maxPerDay) {
          throw new Error("MAX_PER_DAY");
        }

        // Re-check availability engine
        const availability = await getDayAvailabilityFromDb({
          dateStr,
          serviceIds,
          staffId,
        });
        const matchedSlot = availability.slots.find(
          (slot) => new Date(slot.startTimeIso).getTime() === startTime.getTime()
        );

        if (!matchedSlot) {
          return { conflict: true as const, alternatives: availability.slots.slice(0, 4) };
        }

        const manageToken = crypto.randomBytes(24).toString("hex");
        const manageTokenHash = crypto
          .createHash("sha256")
          .update(manageToken)
          .digest("hex");

        const booking = await tx.booking.create({
          data: {
            reference: generateReference(),
            customerId: customer.id,
            staffId: matchedSlot.staffId,
            status: bookingStatus,
            source: BookingSource.ONLINE,
            startTime,
            endTime,
            totalDurationMinutes,
            totalPriceCents,
            notes: notes?.trim() || null,
            pendingExpiresAt,
            idempotencyKey,
            manageTokenHash,
            items: {
              create: services.map((s) => ({
                serviceId: s.id,
                staffId: matchedSlot.staffId,
                serviceNameSnapshot: s.name,
                durationMinutesSnapshot: s.durationMinutes,
                bufferMinutesSnapshot: s.bufferMinutes,
                priceCentsSnapshot: s.priceCents,
              })),
            },
          },
          include: {
            staff: { select: { id: true, name: true, roleTitle: true } },
            items: true,
          },
        });

        return { conflict: false as const, booking, manageToken };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    if (created.conflict) {
      return NextResponse.json(
        {
          error: "That time slot was just reserved. Please choose one of the nearest available times.",
          alternatives: created.alternatives,
        },
        { status: 409 }
      );
    }

    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const manageUrl = `${baseUrl}/book/manage/${created.booking.id}?token=${created.manageToken}`;
    const servicesLabel = created.booking.items.map((i) => i.serviceNameSnapshot).join(" + ");
    const dateTimeLabel = formatInTimeZone(
      created.booking.startTime,
      tz,
      "EEE, MMM d, yyyy 'at' h:mm a"
    );

    await sendLoggedEmail({
      to: customer.email,
      template:
        created.booking.status === BookingStatus.PENDING_APPROVAL
          ? "booking_pending"
          : "booking_confirmed",
      subject:
        created.booking.status === BookingStatus.PENDING_APPROVAL
          ? `Booking request received (${created.booking.reference}) · ${SALON_CONFIG.name}`
          : `Appointment confirmed (${created.booking.reference}) · ${SALON_CONFIG.name}`,
      relatedBookingId: created.booking.id,
      html: buildBookingEmailHtml({
        heading:
          created.booking.status === BookingStatus.PENDING_APPROVAL
            ? "We received your request"
            : "Your appointment is confirmed",
        intro:
          created.booking.status === BookingStatus.PENDING_APPROVAL
            ? "Our team will review and confirm your requested time shortly."
            : "We look forward to welcoming you. All services are paid in person at the salon.",
        reference: created.booking.reference,
        servicesLabel,
        dateTimeLabel,
        staffLabel: created.booking.staff?.name || "Available specialist",
        manageUrl,
      }),
    });

    const salonAlertEmail = process.env.SALON_NOTIFICATION_EMAIL;
    if (salonAlertEmail) {
      await sendLoggedEmail({
        to: salonAlertEmail,
        template: "salon_new_booking_alert",
        subject: `New booking: ${created.booking.reference} · ${customer.name}`,
        relatedBookingId: created.booking.id,
        html: buildBookingEmailHtml({
          heading: "New online booking",
          intro: `Booked by ${customer.name} (${customer.email}).`,
          reference: created.booking.reference,
          servicesLabel,
          dateTimeLabel,
          staffLabel: created.booking.staff?.name || "Available specialist",
        }),
      });
    }

    return NextResponse.json({
      ok: true,
      booking: created.booking,
      manageToken: created.manageToken,
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "MAX_ACTIVE_BOOKINGS") {
        return NextResponse.json(
          { error: "You have reached the maximum number of active upcoming appointments." },
          { status: 400 }
        );
      }
      if (err.message === "CUSTOMER_OVERLAP") {
        return NextResponse.json(
          { error: "You already have another appointment overlapping this time." },
          { status: 400 }
        );
      }
      if (err.message === "MAX_PER_DAY") {
        return NextResponse.json(
          { error: "You have reached the daily appointment limit for this date." },
          { status: 400 }
        );
      }
    }
    console.error("Create booking error:", err);
    return NextResponse.json(
      { error: "Unable to complete your booking right now. Please try again." },
      { status: 500 }
    );
  }
}
