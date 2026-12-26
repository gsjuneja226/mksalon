import { NextRequest, NextResponse } from "next/server";
import {
  BookingStatus,
  NotificationStatus,
  StoreStatusMode,
  WaitlistStatus,
} from "@prisma/client";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/db/prisma";
import { SALON_CONFIG } from "@/lib/config/salon";
import {
  buildBookingEmailHtml,
  notifyNextWaitlistCustomer,
  sendLoggedEmail,
} from "@/lib/email/notifications";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get("authorization");
  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {

  const now = new Date();
  const results = {
    remindersSent: 0,
    pendingExpired: 0,
    waitlistExpired: 0,
    statusReverted: 0,
    retriedNotifications: 0,
    morningDigestSent: false,
    prunedOtpCodes: 0,
    prunedLogs: 0,
  };

  // 1. Auto-revert StoreStatus if autoRevertAt passed
  const latestStatus = await prisma.storeStatus.findFirst({
    orderBy: { updatedAt: "desc" },
  });
  if (latestStatus && latestStatus.autoRevertAt && latestStatus.autoRevertAt <= now) {
    await prisma.storeStatus.create({
      data: {
        mode: StoreStatusMode.OPEN,
        message: "Accepting online bookings · Walk-ins welcome as space allows",
      },
    });
    results.statusReverted += 1;
  }

  // 2. Auto-expire PENDING_APPROVAL bookings only once current time exceeds startTime (Ohio time)
  const expiredPending = await prisma.booking.findMany({
    where: {
      status: BookingStatus.PENDING_APPROVAL,
      startTime: { lt: now },
    },
    include: { customer: true, staff: true, items: true },
  });

  for (const bk of expiredPending) {
    await prisma.booking.update({
      where: { id: bk.id },
      data: { status: BookingStatus.EXPIRED },
    });
    await sendLoggedEmail({
      to: bk.customer.email,
      template: "pending_expired",
      subject: `Appointment request expired (${bk.reference}) · ${SALON_CONFIG.name}`,
      relatedBookingId: bk.id,
      html: buildBookingEmailHtml({
        heading: "Your booking request expired",
        intro: "The requested appointment time passed before we could confirm it. Please choose a new time online or call us.",
        reference: bk.reference,
        servicesLabel: bk.items.map((i) => i.serviceNameSnapshot).join(" + "),
        dateTimeLabel: formatInTimeZone(
          bk.startTime,
          SALON_CONFIG.timezone,
          "EEE, MMM d, yyyy 'at' h:mm a"
        ),
        staffLabel: bk.staff?.name || "Available specialist",
      }),
    });
    results.pendingExpired += 1;
  }

  // 3. 24-hour automatic customer reminders (any confirmed booking 1h–25h away not yet reminded)
  const in1h = new Date(now.getTime() + 1 * 60 * 60 * 1000);
  const in25h = new Date(now.getTime() + 25 * 60 * 60 * 1000);
  const upcomingForReminder = await prisma.booking.findMany({
    where: {
      status: BookingStatus.CONFIRMED,
      startTime: { gte: in1h, lte: in25h },
    },
    include: { customer: true, staff: true, items: true },
  });

  if (upcomingForReminder.length > 0) {
    const sentLogs = await prisma.notificationLog.findMany({
      where: {
        relatedBookingId: { in: upcomingForReminder.map((b) => b.id) },
        template: "reminder_24h",
        status: NotificationStatus.SENT,
      },
      select: { relatedBookingId: true },
    });
    const alreadyRemindedIds = new Set(
      sentLogs.map((l) => l.relatedBookingId).filter((id): id is string => Boolean(id))
    );

    for (const bk of upcomingForReminder) {
      if (alreadyRemindedIds.has(bk.id)) continue;

      const dateTimeLabel = `${formatInTimeZone(
        bk.startTime,
        SALON_CONFIG.timezone,
        "EEE, MMM d, yyyy 'at' h:mm a"
      )} – ${formatInTimeZone(bk.endTime, SALON_CONFIG.timezone, "h:mm a")} (${bk.totalDurationMinutes} min)`;

      const sent = await sendLoggedEmail({
        to: bk.customer.email,
        template: "reminder_24h",
        subject: `Reminder: Your appointment in 24 hrs (${bk.reference}) · ${SALON_CONFIG.name}`,
        relatedBookingId: bk.id,
        html: buildBookingEmailHtml({
          heading: "Your appointment is coming up",
          intro: `This is a friendly 24-hour reminder for your upcoming visit at ${SALON_CONFIG.name}. Need to adjust anything? Call us at ${SALON_CONFIG.phone.display}.`,
          reference: bk.reference,
          servicesLabel: bk.items.map((i) => i.serviceNameSnapshot).join(" + "),
          dateTimeLabel,
          staffLabel: bk.staff?.name || "MK Salon & Spa",
        }),
      });
      if (sent) {
        results.remindersSent += 1;
      }
    }
  }

  // 4. Expire unclaimed waitlist offers & advance queue
  const expiredWaitlist = await prisma.waitlistEntry.findMany({
    where: {
      status: WaitlistStatus.OFFERED,
      offerExpiresAt: { lte: now },
    },
  });
  for (const w of expiredWaitlist) {
    await prisma.waitlistEntry.update({
      where: { id: w.id },
      data: { status: WaitlistStatus.EXPIRED },
    });
    await notifyNextWaitlistCustomer(w.desiredDate).catch(() => {});
    results.waitlistExpired += 1;
  }

  // 5. Retry failed notifications (up to 3 attempts)
  const failedLogs = await prisma.notificationLog.findMany({
    where: {
      status: NotificationStatus.FAILED,
      attempts: { lt: 3 },
    },
    take: 10,
  });
  for (const log of failedLogs) {
    await prisma.notificationLog.update({
      where: { id: log.id },
      data: { attempts: log.attempts + 1 },
    });
    results.retriedNotifications += 1;
  }

  // 6. Daily Morning Schedule Digest Email to Salon Owner (runs at 13:00 UTC = 8am EST / 9am EDT)
  const digestRecipient =
    process.env.SALON_NOTIFICATION_EMAIL || SALON_CONFIG.email.display;
  const tz = SALON_CONFIG.timezone;
  const todayStr = formatInTimeZone(now, tz, "yyyy-MM-dd");
  const todayStartUtc = fromZonedTime(`${todayStr}T00:00:00`, tz);
  const todayEndUtc = fromZonedTime(`${todayStr}T23:59:59`, tz);

  const alreadySentDigest = await prisma.notificationLog.findFirst({
    where: {
      template: "owner_morning_digest",
      status: NotificationStatus.SENT,
      createdAt: { gte: todayStartUtc },
    },
  });

  if (!alreadySentDigest && digestRecipient) {
    const todaysApproved = await prisma.booking.findMany({
      where: {
        status: BookingStatus.CONFIRMED,
        startTime: { gte: todayStartUtc, lte: todayEndUtc },
      },
      include: { customer: true, items: true },
      orderBy: { startTime: "asc" },
    });

    const esc = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

    const totalExpected = todaysApproved.reduce((sum, b) => sum + b.totalPriceCents, 0);
    const rowsHtml =
      todaysApproved.length === 0
        ? `<p style="font-size:14px;color:#525d5d;">No approved appointments scheduled yet for today.</p>`
        : `<table style="width:100%;border-collapse:collapse;font-size:13px;">
            ${todaysApproved
              .map(
                (b) => `<tr>
                  <td style="padding:10px 8px;border-bottom:1px solid #e8e2e0;font-weight:600;color:#2C4A4A;white-space:nowrap;">
                    ${formatInTimeZone(b.startTime, tz, "h:mm a")} – ${formatInTimeZone(b.endTime, tz, "h:mm a")}
                  </td>
                  <td style="padding:10px 8px;border-bottom:1px solid #e8e2e0;">
                    <strong>${esc(b.customer.name)}</strong>${b.customer.phone ? ` (${esc(b.customer.phone)})` : ""}<br/>
                    <span style="color:#525d5d;">${esc(b.items.map((i) => i.serviceNameSnapshot).join(" + "))} · ${b.totalDurationMinutes} min</span>
                  </td>
                  <td style="padding:10px 8px;border-bottom:1px solid #e8e2e0;text-align:right;font-weight:600;">
                    $${(b.totalPriceCents / 100).toFixed(0)}
                  </td>
                </tr>`
              )
              .join("")}
          </table>`;

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://mksalon-ten.vercel.app";
    const digestHtml = `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:580px;margin:0 auto;padding:28px 20px;color:#121616;background:#ffffff;">
        <p style="font-size:12px;color:#2C4A4A;font-weight:600;margin:0 0 6px;">${SALON_CONFIG.name} · Morning Schedule</p>
        <h1 style="font-family:Georgia,serif;font-size:26px;color:#2C4A4A;font-weight:500;margin:0 0 12px;">
          ${formatInTimeZone(now, tz, "EEEE, MMM d, yyyy")}
        </h1>
        <p style="font-size:14px;color:#525d5d;margin:0 0 18px;">
          <strong>${todaysApproved.length}</strong> approved appointment${todaysApproved.length === 1 ? "" : "s"} today · Expected total: <strong>$${(totalExpected / 100).toFixed(0)}</strong>
        </p>
        ${rowsHtml}
        <p style="margin:22px 0 0;">
          <a href="${siteUrl}/admin/upcoming" style="display:inline-block;background:#2C4A4A;color:#ffffff;text-decoration:none;padding:10px 20px;border-radius:999px;font-size:13px;font-weight:500;">
            Open Upcoming Appointments
          </a>
        </p>
      </div>
    `;

    results.morningDigestSent = await sendLoggedEmail({
      to: digestRecipient,
      template: "owner_morning_digest",
      subject: `Today's schedule (${todaysApproved.length} booked) · ${formatInTimeZone(now, tz, "EEE, MMM d")}`,
      html: digestHtml,
    });
  }

  // 7. Auto-prune expired OTPs (>24h old) & technical logs (>60 days old).
  // Customer profiles and Booking history are NEVER pruned.
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
  const [prunedOtps, prunedNotifs, prunedAudits] = await Promise.all([
    prisma.otpCode.deleteMany({ where: { expiresAt: { lt: oneDayAgo } } }),
    prisma.notificationLog.deleteMany({ where: { createdAt: { lt: sixtyDaysAgo } } }),
    prisma.auditLog.deleteMany({ where: { createdAt: { lt: sixtyDaysAgo } } }),
  ]);
  results.prunedOtpCodes = prunedOtps.count;
  results.prunedLogs = prunedNotifs.count + prunedAudits.count;

  return NextResponse.json({ ok: true, results });
  } catch (err) {
    console.error("Cron error:", err);
    return NextResponse.json(
      { error: "Cron job failed." },
      { status: 500 }
    );
  }
}
