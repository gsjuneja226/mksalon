import { NextRequest, NextResponse } from "next/server";
import {
  BookingStatus,
  NotificationStatus,
  StoreStatusMode,
  WaitlistStatus,
} from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "@/lib/db/prisma";
import { SALON_CONFIG } from "@/lib/config/salon";
import {
  buildBookingEmailHtml,
  notifyNextWaitlistCustomer,
  sendLoggedEmail,
} from "@/lib/email/notifications";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  if (secret && authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const results = {
    remindersSent: 0,
    pendingExpired: 0,
    waitlistExpired: 0,
    statusReverted: 0,
    retriedNotifications: 0,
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

  // 2. Auto-expire PENDING_APPROVAL bookings past pendingExpiresAt
  const expiredPending = await prisma.booking.findMany({
    where: {
      status: BookingStatus.PENDING_APPROVAL,
      pendingExpiresAt: { lte: now },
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
        intro: "We were unable to confirm your request within the approval window. Please choose a new time online or call us.",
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

  // 3. 24-hour reminders (window: 23h to 25h from now)
  const in23h = new Date(now.getTime() + 23 * 60 * 60 * 1000);
  const in25h = new Date(now.getTime() + 25 * 60 * 60 * 1000);
  const upcomingForReminder = await prisma.booking.findMany({
    where: {
      status: BookingStatus.CONFIRMED,
      startTime: { gte: in23h, lte: in25h },
    },
    include: { customer: true, staff: true, items: true },
  });

  for (const bk of upcomingForReminder) {
    const alreadySent = await prisma.notificationLog.findFirst({
      where: {
        relatedBookingId: bk.id,
        template: "reminder_24h",
        status: NotificationStatus.SENT,
      },
    });
    if (alreadySent) continue;

    await sendLoggedEmail({
      to: bk.customer.email,
      template: "reminder_24h",
      subject: `Reminder: Your visit tomorrow (${bk.reference}) · ${SALON_CONFIG.name}`,
      relatedBookingId: bk.id,
      html: buildBookingEmailHtml({
        heading: "See you tomorrow",
        intro: "This is a friendly reminder of your upcoming appointment at MK Salon & Spa.",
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
    results.remindersSent += 1;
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

  return NextResponse.json({ ok: true, results });
}
