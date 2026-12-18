import { prisma } from "@/lib/db/prisma";
import { AvailabilityManager } from "@/components/admin/availability-manager";

export const dynamic = "force-dynamic";

export default async function AdminAvailabilityPage() {
  const [blocks, staffList, capacity, windowRule] = await Promise.all([
    prisma.blockedPeriod.findMany({ orderBy: { startAt: "desc" }, take: 50 }),
    prisma.staff.findMany({ where: { active: true }, select: { id: true, name: true } }),
    prisma.capacityRule.findFirst({ where: { active: true } }),
    prisma.bookingWindow.findFirst({ where: { active: true } }),
  ]);

  return (
    <AvailabilityManager
      blocks={blocks.map((b) => ({
        ...b,
        startAt: b.startAt.toISOString(),
        endAt: b.endAt.toISOString(),
      }))}
      staffList={staffList}
      capacity={{
        maxConcurrentStore: capacity?.maxConcurrentStore ?? 3,
        maxConcurrentPerSlot: capacity?.maxConcurrentPerSlot ?? 3,
        maxBookingsPerDay: capacity?.maxBookingsPerDay ?? 24,
        maxPerStaffPerDay: capacity?.maxPerStaffPerDay ?? 10,
      }}
      windowRule={{
        rollingMaxAdvanceDays: windowRule?.rollingMaxAdvanceDays ?? 60,
        openFromDateStr: windowRule?.openFromDate
          ? windowRule.openFromDate.toISOString().slice(0, 10)
          : "",
        openUntilDateStr: windowRule?.openUntilDate
          ? windowRule.openUntilDate.toISOString().slice(0, 10)
          : "",
      }}
    />
  );
}
