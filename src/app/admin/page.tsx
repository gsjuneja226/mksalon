import Link from "next/link";
import { BookingStatus, WalkInStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireAdminSession } from "@/lib/auth/admin-auth";
import { StoreStatusControl } from "@/components/admin/store-status-control";
import { BookingsChart } from "@/components/admin/bookings-chart";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn, formatCurrency } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const admin = await requireAdminSession();
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setUTCHours(0, 0, 0, 0);
  const endOfDay = new Date(now);
  endOfDay.setUTCHours(23, 59, 59, 999);

  const staffScope =
    admin?.role === "STAFF" && admin.staffId ? { staffId: admin.staffId } : {};

  let storeStatus: { mode: "OPEN" | "BUSY" | "FULL" | "BOOKING_PAUSED" | "CLOSED_NOW" | "CLOSED_TODAY" | "CLOSED_RANGE"; occupiedSlots?: number; message: string | null; waitMinutes: number | null } | null = null;
  let todayBookings: {
    id: string;
    status: string;
    startTime: Date;
    endTime: Date;
    totalDurationMinutes: number;
    totalPriceCents: number;
    customer: { name: string };
    staff: { name: string } | null;
    items: { serviceNameSnapshot: string }[];
  }[] = [];
  let pendingApprovals = 0;
  let waitlistCount = 0;
  let walkInCount = 0;
  let noShowCount = 0;
  let onlineInUseNow = 0;
  let activeWalkIns: {
    id: string;
    customerName: string;
    estimatedWaitMinutes: number;
    endsAtIso: string;
  }[] = [];

  try {
    const [sStatus, tBookings, pApprovals, wCount, wiRows, nsCount, oInUse] =
      await Promise.all([
        prisma.storeStatus.findFirst({ orderBy: { updatedAt: "desc" } }),
        prisma.booking.findMany({
          where: {
            ...staffScope,
            startTime: { gte: startOfDay, lte: endOfDay },
          },
          include: { customer: true, staff: true, items: true },
          orderBy: { startTime: "asc" },
        }),
        prisma.booking.count({
          where: { ...staffScope, status: BookingStatus.PENDING_APPROVAL },
        }),
        prisma.waitlistEntry.count({ where: { status: "WAITING" } }),
        prisma.walkInQueueEntry.findMany({
          where: { status: WalkInStatus.WAITING },
          orderBy: { createdAt: "asc" },
        }),
        prisma.booking.count({ where: { status: BookingStatus.NO_SHOW } }),
        prisma.booking.count({
          where: {
            startTime: { lte: now },
            endTime: { gt: now },
            status: { in: [BookingStatus.CONFIRMED, BookingStatus.PENDING_APPROVAL] },
          },
        }),
      ]);
    storeStatus = sStatus;
    todayBookings = tBookings;
    pendingApprovals = pApprovals;
    waitlistCount = wCount;
    activeWalkIns = wiRows
      .map((w) => ({
        id: w.id,
        customerName: w.customerName,
        estimatedWaitMinutes: w.estimatedWaitMinutes,
        endsAtIso: new Date(
          w.createdAt.getTime() + w.estimatedWaitMinutes * 60 * 1000
        ).toISOString(),
      }))
      .filter((w) => new Date(w.endsAtIso) > now);
    walkInCount = activeWalkIns.length;
    noShowCount = nsCount;
    onlineInUseNow = oInUse;
  } catch {
    // Fallback to demo preview metrics when DATABASE_URL is not connected yet
    storeStatus = { mode: "OPEN", message: "Walk-ins welcome · Pickerington, OH", waitMinutes: null };
    todayBookings = [
      {
        id: "demo-1",
        status: "CONFIRMED",
        startTime: new Date(),
        endTime: new Date(Date.now() + 60 * 60 * 1000),
        totalDurationMinutes: 60,
        totalPriceCents: 7700,
        customer: { name: "Claire Bennett (Demo)" },
        staff: { name: "Mikky Kaur" },
        items: [{ serviceNameSnapshot: "Eyebrow Lamination + Tint" }],
      },
    ];
  }

  const chartData = [
    { day: "Mon", bookings: 6 },
    { day: "Tue", bookings: 8 },
    { day: "Wed", bookings: 7 },
    { day: "Thu", bookings: 10 },
    { day: "Fri", bookings: 12 },
    { day: "Sat", bookings: 14 },
    { day: "Today", bookings: todayBookings.length },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-medium text-brand">
            Salon dashboard
          </h1>
          <p className="text-sm text-text-muted">
            Live overview of today&apos;s schedule, approvals, and studio status.
          </p>
        </div>
        <Link
          href="/admin/appointments"
          className={cn(buttonVariants({ variant: "primary", size: "md" }))}
        >
          Manage appointments
        </Link>
      </div>

      {admin?.role === "OWNER" && (
        <StoreStatusControl
          initialMode={storeStatus?.mode || "OPEN"}
          initialMessage={storeStatus?.message || null}
          initialWaitMinutes={storeStatus?.waitMinutes || null}
          initialOccupiedSlots={storeStatus?.occupiedSlots ?? 0}
          onlineInUseNow={onlineInUseNow}
          initialWalkIns={activeWalkIns}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card tone="white" className="p-5">
          <p className="text-xs text-text-muted">Today&apos;s bookings</p>
          <p className="mt-1 font-display text-4xl font-medium text-brand">
            {todayBookings.length}
          </p>
        </Card>
        <Card tone="blush" className="p-5">
          <p className="text-xs text-brand">Pending approval</p>
          <p className="mt-1 font-display text-4xl font-medium text-brand">
            {pendingApprovals}
          </p>
        </Card>
        <Card tone="white" className="p-5">
          <p className="text-xs text-text-muted">Waitlist / Walk-ins</p>
          <p className="mt-1 font-display text-4xl font-medium text-brand">
            {waitlistCount} / {walkInCount}
          </p>
        </Card>
        <Card tone="white" className="p-5">
          <p className="text-xs text-text-muted">Total no-shows</p>
          <p className="mt-1 font-display text-4xl font-medium text-brand">
            {noShowCount}
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card tone="white" className="p-6 space-y-4 lg:col-span-7">
          <h2 className="font-display text-2xl font-medium text-brand">
            Today&apos;s timeline
          </h2>
          {todayBookings.length === 0 ? (
            <p className="text-sm text-text-muted">No appointments scheduled for today yet.</p>
          ) : (
            <div className="space-y-3">
              {todayBookings.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface-soft p-4"
                >
                  <div>
                    <p className="text-sm font-medium text-brand">
                      {b.customer.name} · {b.items.map((i) => i.serviceNameSnapshot).join(" + ")}
                    </p>
                    <p className="text-xs text-text-muted">
                      {b.startTime.toLocaleTimeString("en-US", {
                        timeZone: "America/New_York",
                        hour: "numeric",
                        minute: "2-digit",
                      })}{" "}
                      –{" "}
                      {b.endTime.toLocaleTimeString("en-US", {
                        timeZone: "America/New_York",
                        hour: "numeric",
                        minute: "2-digit",
                      })}{" "}
                      ({b.totalDurationMinutes} min) · {b.staff?.name || "Unassigned"} ·{" "}
                      {formatCurrency(b.totalPriceCents)}
                    </p>
                  </div>
                  <Badge variant={b.status === "CONFIRMED" ? "success" : "warning"}>
                    {b.status.replace(/_/g, " ")}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card tone="white" className="p-6 space-y-4 lg:col-span-5">
          <h2 className="font-display text-2xl font-medium text-brand">
            Weekly volume
          </h2>
          <BookingsChart data={chartData} />
        </Card>
      </div>
    </div>
  );
}
