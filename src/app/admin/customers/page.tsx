import { prisma } from "@/lib/db/prisma";
import { CustomersManager } from "@/components/admin/customers-manager";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const customers = await prisma.customer.findMany({
    where: { deletedAt: null },
    include: { _count: { select: { bookings: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <CustomersManager
      customers={customers.map((c) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        verifiedEmail: c.verifiedEmail,
        strikes: c.strikes,
        blocked: c.blocked,
        bookingsCount: c._count.bookings,
      }))}
    />
  );
}
