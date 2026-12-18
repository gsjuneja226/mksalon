import { prisma } from "@/lib/db/prisma";
import { requireAdminSession } from "@/lib/auth/admin-auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function AdminCalendarPage() {
  const admin = await requireAdminSession();
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const weekEnd = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [staffList, bookings, blocks] = await Promise.all([
    prisma.staff.findMany({
      where: {
        active: true,
        ...(admin?.role === "STAFF" && admin.staffId ? { id: admin.staffId } : {}),
      },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.booking.findMany({
      where: {
        startTime: { gte: today, lte: weekEnd },
        status: { in: ["CONFIRMED", "PENDING_APPROVAL", "COMPLETED"] },
      },
      include: { customer: true, items: true },
      orderBy: { startTime: "asc" },
    }),
    prisma.blockedPeriod.findMany({
      where: { startAt: { lte: weekEnd }, endAt: { gte: today } },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-medium text-brand">
          7-Day Staff Calendar
        </h1>
        <p className="text-sm text-text-muted">
          Per-staff columns with appointment tints and blocked periods.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {staffList.map((st) => {
          const staffBookings = bookings.filter((b) => b.staffId === st.id);
          const staffBlocks = blocks.filter(
            (bl) => bl.scope === "STORE" || bl.staffId === st.id
          );

          return (
            <Card key={st.id} tone="white" className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h2 className="font-display text-2xl font-medium text-brand">
                    {st.name}
                  </h2>
                  <p className="text-xs text-text-muted">{st.roleTitle}</p>
                </div>
                <span
                  className="h-4 w-4 rounded-full border border-border"
                  style={{ backgroundColor: st.accentTint }}
                />
              </div>

              {staffBlocks.length > 0 && (
                <div className="space-y-2">
                  {staffBlocks.map((bl) => (
                    <div
                      key={bl.id}
                      className="rounded-xl border border-dashed border-danger/40 bg-danger/5 p-3 text-xs"
                    >
                      <p className="font-medium text-danger">Blocked: {bl.reason}</p>
                      <p className="text-text-muted">
                        {bl.startAt.toLocaleDateString()} – {bl.endAt.toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {staffBookings.length === 0 ? (
                <p className="text-xs text-text-muted">No upcoming bookings in the next 7 days.</p>
              ) : (
                <div className="space-y-2.5">
                  {staffBookings.map((b) => (
                    <div
                      key={b.id}
                      className="rounded-2xl border border-border p-3.5 text-xs space-y-1"
                      style={{ backgroundColor: `${st.accentTint}66` }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-brand">
                          {b.startTime.toLocaleString("en-US", {
                            weekday: "short",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                        <Badge variant={b.status === "CONFIRMED" ? "success" : "warning"}>
                          {b.status.replace(/_/g, " ")}
                        </Badge>
                      </div>
                      <p className="font-medium text-text">{b.customer.name}</p>
                      <p className="text-text-muted">
                        {b.items.map((i) => i.serviceNameSnapshot).join(" + ")}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
