import { prisma } from "@/lib/db/prisma";
import { AppointmentsManager } from "@/components/admin/appointments-manager";

export const dynamic = "force-dynamic";

export default async function AdminAppointmentsPage() {
  const [bookings, services] = await Promise.all([
    prisma.booking.findMany({
      include: {
        customer: { select: { id: true, name: true, email: true, phone: true } },
        items: { select: { serviceNameSnapshot: true } },
      },
      orderBy: [{ status: "asc" }, { startTime: "desc" }],
      take: 60,
    }),
    prisma.service.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, durationMinutes: true },
    }),
  ]);

  const now = new Date();
  return (
    <AppointmentsManager
      serverNowIso={now.toISOString()}
      initialBookings={bookings.map((b) => ({
        id: b.id,
        reference: b.reference,
        status: b.status,
        source: b.source,
        startTime: b.startTime.toISOString(),
        endTime: b.endTime.toISOString(),
        totalDurationMinutes: b.totalDurationMinutes,
        totalPriceCents: b.totalPriceCents,
        notes: b.notes,
        internalNotes: b.internalNotes,
        customer: b.customer,
        items: b.items,
      }))}
      services={services}
    />
  );
}
