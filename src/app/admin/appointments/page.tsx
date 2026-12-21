import { prisma } from "@/lib/db/prisma";
import { requireAdminSession } from "@/lib/auth/admin-auth";
import { AppointmentsManager } from "@/components/admin/appointments-manager";

export const dynamic = "force-dynamic";

export default async function AdminAppointmentsPage() {
  const admin = await requireAdminSession();

  const [bookings, services, staffList] = await Promise.all([
    prisma.booking.findMany({
      where:
        admin?.role === "STAFF" && admin.staffId
          ? { staffId: admin.staffId }
          : undefined,
      include: {
        customer: { select: { name: true, email: true } },
        staff: { select: { id: true, name: true } },
        items: { select: { serviceNameSnapshot: true } },
      },
      orderBy: { startTime: "desc" },
      take: 100,
    }),
    prisma.service.findMany({ where: { active: true }, select: { id: true, name: true } }),
    prisma.staff.findMany({ where: { active: true }, select: { id: true, name: true } }),
  ]);

  return (
    <AppointmentsManager
      initialBookings={bookings.map((b) => ({
        ...b,
        startTime: b.startTime.toISOString(),
        endTime: b.endTime.toISOString(),
      }))}
      services={services}
      staffList={staffList}
    />
  );
}
