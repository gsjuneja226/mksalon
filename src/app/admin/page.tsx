import Link from "next/link";
import { BookingStatus, NotificationStatus } from "@prisma/client";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/db/prisma";
import { requireAdminSession } from "@/lib/auth/admin-auth";
import { SALON_CONFIG } from "@/lib/config/salon";
import { StoreStatusControl } from "@/components/admin/store-status-control";
import { PendingRequestsPanel } from "@/components/admin/pending-requests-panel";
import { UpcomingRemindersPanel } from "@/components/admin/upcoming-reminders-panel";
import { BookingsChart } from "@/components/admin/bookings-chart";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn, formatCurrency } from "@/lib/utils";

export const dynamic = "force-dynamic";

function getFriendlyStatus(status: string): {
  label: string;
  variant: "success" | "warning" | "danger" | "default";
} {
  switch (status) {
    case "CONFIRMED":
      return { label: "Booked", variant: "success" };
    case "PENDING_APPROVAL":
      return { label: "Pending Approval", variant: "warning" };
    case "DECLINED":
      return { label: "Request Rejected", variant: "danger" };
    case "COMPLETED":
      return { label: "Completed", variant: "default" };
    case "NO_SHOW":
      return { label: "No-show", variant: "danger" };
    case "EXPIRED":
      return { label: "Expired", variant: "default" };
    default:
      return { label: "Cancelled", variant: "default" };
  }
}

export default async function AdminDashboardPage() {
  const admin = await requireAdminSession();
  const tz = SALON_CONFIG.timezone;
  const now = new Date();
  const todayStr = formatInTimeZone(now, tz, "yyyy-MM-dd");
  const startOfDayUtc = fromZonedTime(`${todayStr}T00:00:00`, tz);
  const endOfDayUtc = fromZonedTime(`${todayStr}T23:59:59`, tz);

  const sevenDaysAgoStr = formatInTimeZone(
    new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000),
    tz,
    "yyyy-MM-dd"
  );
  const sevenDaysStartUtc = fromZonedTime(`${sevenDaysAgoStr}T00:00:00`, tz);

  // Batch queries in groups of <=4 to stay under Cloudflare Workers' 6 concurrent subrequest limit.
  const [storeStatus, todayBookings, completedTodayBookings, pendingBookings] =
    await Promise.all([
      prisma.storeStatus.findFirst({ orderBy: { updatedAt: "desc" } }),
      prisma.booking.findMany({
        where: {
          startTime: { gte: startOfDayUtc, lte: endOfDayUtc },
        },
        include: { customer: true, staff: true, items: true },
        orderBy: { startTime: "asc" },
      }),
      prisma.booking.findMany({
        where: {
          status: BookingStatus.COMPLETED,
          OR: [
            { startTime: { gte: startOfDayUtc, lte: endOfDayUtc } },
            { updatedAt: { gte: startOfDayUtc, lte: endOfDayUtc } },
          ],
        },
        select: { id: true, status: true, totalPriceCents: true },
      }),
      prisma.booking.findMany({
        where: {
          status: BookingStatus.PENDING_APPROVAL,
          startTime: { gte: now },
        },
        include: { customer: true, items: true },
        orderBy: { startTime: "asc" },
        take: 25,
      }),
    ]);

  const [upcomingBookings, weekBookings, noShowCount] = await Promise.all([
    prisma.booking.findMany({
      where: {
        status: BookingStatus.CONFIRMED,
        endTime: { gt: now },
      },
      include: { customer: true, items: true },
      orderBy: { startTime: "asc" },
      take: 25,
    }),
    prisma.booking.findMany({
      where: {
        status: { notIn: [BookingStatus.DECLINED, BookingStatus.EXPIRED] },
        OR: [
          { startTime: { gte: sevenDaysStartUtc } },
          { updatedAt: { gte: sevenDaysStartUtc }, status: BookingStatus.COMPLETED },
        ],
      },
      select: { id: true, startTime: true, updatedAt: true, status: true, totalPriceCents: true },
    }),
    prisma.booking.count({ where: { status: BookingStatus.NO_SHOW } }),
  ]);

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

  // Build real 7-day booking counts in salon timezone
  const dayCounts = new Map<string, number>();
  for (let i = 6; i >= 0; i--) {
    const dStr = formatInTimeZone(
      new Date(now.getTime() - i * 24 * 60 * 60 * 1000),
      tz,
      "yyyy-MM-dd"
    );
    dayCounts.set(dStr, 0);
  }
  for (const b of weekBookings) {
    const dStr = formatInTimeZone(b.startTime, tz, "yyyy-MM-dd");
    if (dayCounts.has(dStr)) {
      dayCounts.set(dStr, (dayCounts.get(dStr) || 0) + 1);
    }
  }
  const chartData = Array.from(dayCounts.entries()).map(([dStr, count]) => ({
    day:
      dStr === todayStr
        ? "Today"
        : formatInTimeZone(fromZonedTime(`${dStr}T12:00:00`, tz), tz, "EEE"),
    bookings: count,
  }));

  const todayIdsSeen = new Set<string>();
  const todayConfirmedOrCompleted = [
    ...todayBookings.filter(
      (b) => b.status === BookingStatus.CONFIRMED || b.status === BookingStatus.COMPLETED
    ),
    ...completedTodayBookings,
  ].filter((b) => {
    if (todayIdsSeen.has(b.id)) return false;
    todayIdsSeen.add(b.id);
    return true;
  });

  const earningTodayCents = todayConfirmedOrCompleted.reduce(
    (sum, b) => sum + b.totalPriceCents,
    0
  );
  const earningWeekCents = weekBookings
    .filter(
      (b) => b.status === BookingStatus.CONFIRMED || b.status === BookingStatus.COMPLETED
    )
    .reduce((sum, b) => sum + b.totalPriceCents, 0);
  const completedWeekCount = weekBookings.filter(
    (b) => b.status === BookingStatus.COMPLETED
  ).length;

  const bookedTodayCount = todayConfirmedOrCompleted.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-medium text-brand sm:text-4xl">
            Salon dashboard
          </h1>
          <p className="text-xs text-text-muted sm:text-sm">
            {formatInTimeZone(now, tz, "EEEE, MMM d · h:mm a")} (Pickerington, OH)
          </p>
        </div>
        <Link
          href="/admin/appointments"
          className={cn(buttonVariants({ variant: "primary", size: "sm" }), "sm:h-10 sm:px-5")}
        >
          Manage all appointments
        </Link>
      </div>

      {/* 1. Pending requests right at the top for 1-tap approve/decline */}
      <PendingRequestsPanel
        initialItems={pendingBookings.map((b) => ({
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
        }))}
      />

      {/* 2. Simple Pause / Resume Online Bookings */}
      {admin?.role === "OWNER" && (
        <StoreStatusControl initialMode={storeStatus?.mode || "OPEN"} />
      )}

      {/* 3. Upcoming Bookings & Reminders */}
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

      {/* 3. Daily / Weekly Earnings & Key numbers */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card tone="white" className="p-4 sm:p-5">
          <p className="text-xs text-text-muted">Today&apos;s earnings</p>
          <p className="mt-1 font-display text-3xl font-medium text-brand sm:text-4xl">
            {formatCurrency(earningTodayCents)}
          </p>
          <p className="text-[11px] text-text-muted">
            {bookedTodayCount} booked/completed
          </p>
        </Card>
        <Card tone="white" className="p-4 sm:p-5">
          <p className="text-xs text-text-muted">7-day earnings</p>
          <p className="mt-1 font-display text-3xl font-medium text-brand sm:text-4xl">
            {formatCurrency(earningWeekCents)}
          </p>
          <p className="text-[11px] text-text-muted">
            {completedWeekCount} completed
          </p>
        </Card>
        <Card tone="white" className="p-4 sm:p-5">
          <p className="text-xs text-text-muted">Pending approval</p>
          <p className="mt-1 font-display text-3xl font-medium text-brand sm:text-4xl">
            {pendingBookings.length}
          </p>
        </Card>
        <Card tone="white" className="p-4 sm:p-5">
          <p className="text-xs text-text-muted">Total no-shows</p>
          <p className="mt-1 font-display text-3xl font-medium text-brand sm:text-4xl">
            {noShowCount}
          </p>
        </Card>
      </div>

      {/* 4. Today's schedule + real 7-day chart */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card tone="white" className="p-4 sm:p-6 space-y-4 lg:col-span-7">
          <h2 className="font-display text-2xl font-medium text-brand">
            Today&apos;s timeline
          </h2>
          {todayBookings.length === 0 ? (
            <p className="text-sm text-text-muted">
              No appointments scheduled for today yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {todayBookings.map((b) => {
                const effectiveStatus =
                  b.status === BookingStatus.PENDING_APPROVAL && b.startTime < now
                    ? BookingStatus.EXPIRED
                    : b.status;
                const st = getFriendlyStatus(effectiveStatus);
                return (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface-soft p-3.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-brand">
                        {b.customer.name} ·{" "}
                        {b.items.map((i) => i.serviceNameSnapshot).join(" + ")}
                      </p>
                      <p className="text-xs text-text-muted">
                        {formatInTimeZone(b.startTime, tz, "h:mm a")} –{" "}
                        {formatInTimeZone(b.endTime, tz, "h:mm a")} ({b.totalDurationMinutes} min) ·{" "}
                        {formatCurrency(b.totalPriceCents)}
                        {b.customer.phone ? ` · ${b.customer.phone}` : ""}
                      </p>
                    </div>
                    <Badge variant={st.variant}>{st.label}</Badge>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card tone="white" className="p-4 sm:p-6 space-y-4 lg:col-span-5">
          <h2 className="font-display text-2xl font-medium text-brand">
            Last 7 days
          </h2>
          <BookingsChart data={chartData} />
        </Card>
      </div>
    </div>
  );
}
