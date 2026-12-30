import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { BookingSource, BookingStatus, OtpPurpose, Prisma } from "@prisma/client";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getCurrentCustomer, isClerkCustomerSession } from "@/lib/auth/customer-session";
import { hashBookingDraft, verifyEmailOtp } from "@/lib/security/otp";
import { generateBookingReference, generateRandomHex } from "@/lib/security/random";
import { getDayAvailabilityFromDb } from "@/lib/availability/loader";
import {
  ACTIVE_BOOKING_STATUSES,
  OVERLAP_LOOKBACK_MS,
  getBookingBufferMinutes,
  getEffectiveEndTime,
  intervalsOverlap,
} from "@/lib/availability/overlap";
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
    const totalDurationMinutes = services.reduce((s, x) => s + x.durationMinutes, 0);
    const totalPriceCents = services.reduce((s, x) => s + x.priceCents, 0);
    const maxBufferMinutes = services.reduce((max, x) => Math.max(max, x.bufferMinutes), 0);
    const endTime = new Date(startTime.getTime() + totalDurationMinutes * 60 * 1000);
    const slotEffectiveEnd = getEffectiveEndTime(endTime, maxBufferMinutes);
    const dateStr = formatInTimeZone(startTime, tz, "yyyy-MM-dd");

    // All online customer bookings arrive as a request awaiting admin approval
    // and only expire once the appointment startTime arrives in Ohio time.
    const bookingStatus = BookingStatus.PENDING_APPROVAL;
    const pendingExpiresAt = startTime;

    // Check full availability BEFORE opening the WebSocket transaction so we
    // don't hold a Serializable transaction open across 14 HTTP queries.
    const availability = await getDayAvailabilityFromDb({
      dateStr,
      serviceIds,
      staffId,
    });
    const matchedSlot = availability.slots.find(
      (slot) => new Date(slot.startTimeIso).getTime() === startTime.getTime()
    );

    if (!matchedSlot) {
      return NextResponse.json(
        {
          error: "That time slot was just reserved. Please choose one of the nearest available times.",
          alternatives: availability.slots.slice(0, 4),
        },
        { status: 409 }
      );
    }

    const capacityRule = await prisma.capacityRule.findFirst({
      where: { active: true },
      select: { maxConcurrentStore: true, maxConcurrentPerSlot: true },
    });
    const maxConcurrent = Math.min(
      capacityRule?.maxConcurrentStore ?? 4,
      capacityRule?.maxConcurrentPerSlot ?? 4
    );

    // Retry up to 3 times if a generated booking reference collides (P2002)
    let created:
      | { conflict: true; alternatives: typeof availability.slots }
      | {
          conflict: false;
          booking: Prisma.BookingGetPayload<{
            include: { staff: { select: { id: true; name: true; roleTitle: true } }; items: true };
          }>;
          manageToken: string;
        }
      | null = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        created = await prisma.$transaction(
          async (tx) => {
            const activeStatuses = ACTIVE_BOOKING_STATUSES;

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

            const dayStart = fromZonedTime(`${dateStr}T00:00:00`, tz);
            const dayEnd = fromZonedTime(`${dateStr}T23:59:59.999`, tz);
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

            // Re-verify all overlaps (customer, store, per-service, staff) including buffer minutes
            const lookbackStart = new Date(startTime.getTime() - OVERLAP_LOOKBACK_MS);
            const candidates = await tx.booking.findMany({
              where: {
                status: { in: activeStatuses },
                startTime: { lt: slotEffectiveEnd },
                endTime: { gt: lookbackStart },
              },
              select: {
                customerId: true,
                staffId: true,
                startTime: true,
                endTime: true,
                items: {
                  select: { serviceId: true, bufferMinutesSnapshot: true },
                },
              },
            });

            const overlapping = candidates.filter((b) =>
              intervalsOverlap(
                b.startTime,
                getEffectiveEndTime(b.endTime, getBookingBufferMinutes(b.items)),
                startTime,
                slotEffectiveEnd
              )
            );

            if (overlapping.some((b) => b.customerId === customer.id)) {
              throw new Error("CUSTOMER_OVERLAP");
            }

            if (overlapping.length >= maxConcurrent) {
              return { conflict: true as const, alternatives: availability.slots.slice(0, 4) };
            }

            for (const srv of services) {
              const sameServiceCount = overlapping.filter((b) =>
                b.items.some((i) => i.serviceId === srv.id)
              ).length;
              if (sameServiceCount >= srv.maxConcurrent) {
                return { conflict: true as const, alternatives: availability.slots.slice(0, 4) };
              }
            }

            if (overlapping.some((b) => b.staffId === matchedSlot.staffId)) {
              return { conflict: true as const, alternatives: availability.slots.slice(0, 4) };
            }

            const manageToken = generateRandomHex(24);
            const manageTokenHash = crypto
              .createHash("sha256")
              .update(manageToken)
              .digest("hex");

            const booking = await tx.booking.create({
              data: {
                reference: generateBookingReference(),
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
        break;
      } catch (txErr) {
        const isRefCollision =
          txErr instanceof Prisma.PrismaClientKnownRequestError &&
          txErr.code === "P2002" &&
          Array.isArray(txErr.meta?.target) &&
          txErr.meta.target.includes("reference");
        if (isRefCollision && attempt < 2) continue;
        throw txErr;
      }
    }

    if (!created || created.conflict) {
      return NextResponse.json(
        {
          error: "That time slot was just reserved. Please choose one of the nearest available times.",
          alternatives: created?.conflict ? created.alternatives : availability.slots.slice(0, 4),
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
      const adminUrl = `${baseUrl}/admin`;
      await sendLoggedEmail({
        to: salonAlertEmail,
        template: "salon_new_booking_alert",
        subject: `New booking: ${created.booking.reference} · ${customer.name}`,
        relatedBookingId: created.booking.id,
        html: buildBookingEmailHtml({
          heading: "New online booking",
          intro: `Booked by ${customer.name} (${customer.email}${customer.phone ? ` · ${customer.phone}` : ""}). Open the admin panel below to approve or decline.`,
          reference: created.booking.reference,
          servicesLabel,
          dateTimeLabel,
          staffLabel: created.booking.staff?.name || "Available specialist",
          manageUrl: adminUrl,
          ctaLabel: "Review & Approve in Admin",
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
