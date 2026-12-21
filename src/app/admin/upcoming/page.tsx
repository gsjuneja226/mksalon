import Link from "next/link";
import { BookingStatus, NotificationStatus } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "@/lib/db/prisma";
import { SALON_CONFIG } from "@/lib/config/salon";
import { UpcomingRemindersPanel } from "@/components/admin/upcoming-reminders-panel";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminUpcomingPage() {
  const tz = SALON_CONFIG.timezone;
  const now = new Date();

  const upcomingBookings = await prisma.booking.findMany({
    where: {
      status: BookingStatus.CONFIRMED,
      endTime: { gt: now },
    },
    include: { customer: true, items: true },
    orderBy: { startTime: "asc" },
    take: 50,
  });

  const upcomingIds = upcomingBookings.map((b) => b.id);
  const reminderLogs =
    upcomingIds.length > 0
      ? await prisma.notificationLog.findMany({
          where: {
            relatedBookingId: { in: upcomingIds },
            template: { in: ["booking_reminder", "booking_reminder_manual"] },
            status: NotificationStatus.SENT,
          },
          orderBy: { sentAt: "desc" },
          select: { relatedBookingId: true, sentAt: true, createdAt: true },
        })
      : [];

  const lastRemindedMap = new Map<string, string>();
  for (const log of reminderLogs) {
    if (log.relatedBookingId && !lastRemindedMap.has(log.relatedBookingId)) {
      lastRemindedMap.set(
        log.relatedBookingId,
        (log.sentAt || log.createdAt).toISOString()
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-medium text-brand sm:text-4xl">
            Upcoming Appointments
          </h1>
          <p className="text-xs text-text-muted sm:text-sm">
            Approved bookings coming up soon · {formatInTimeZone(now, tz, "EEEE, MMM d · h:mm a")} (Pickerington, OH)
          </p>
        </div>
        <Link
          href="/admin/appointments"
          className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
        >
          View all appointments
        </Link>
      </div>

      <UpcomingRemindersPanel
        initialItems={upcomingBookings.map((b) => ({
          id: b.id,
          reference: b.reference,
          startTimeIso: b.startTime.toISOString(),
          endTimeIso: b.endTime.toISOString(),
          totalDurationMinutes: b.totalDurationMinutes,
          totalPriceCents: b.totalPriceCents,
          customerId: b.customer.id,
          customerName: b.customer.name,
          customerEmail: b.customer.email,
          customerPhone: b.customer.phone,
          servicesLabel: b.items.map((i) => i.serviceNameSnapshot).join(" + "),
          notes: b.notes,
          lastRemindedAtIso: lastRemindedMap.get(b.id) || null,
        }))}
      />
    </div>
  );
}
