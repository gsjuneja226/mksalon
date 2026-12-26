import type { Metadata } from "next";
import { getCurrentCustomer } from "@/lib/auth/customer-session";
import { prisma } from "@/lib/db/prisma";
import { AccountDashboard } from "@/components/account/account-dashboard";

export const metadata: Metadata = {
  title: "My Account",
  description: "Manage your MK Salon & Spa appointments and profile.",
};

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const customer = await getCurrentCustomer();

  let initialData = null;
  if (customer) {
    const bookings = await prisma.booking.findMany({
      where: { customerId: customer.id },
      include: {
        staff: { select: { id: true, name: true } },
        items: { select: { id: true, serviceNameSnapshot: true } },
      },
      orderBy: { startTime: "desc" },
      take: 50,
    });

    initialData = {
      customer: {
        id: customer.id,
        email: customer.email,
        name: customer.name,
        phone: customer.phone,
        verifiedEmail: customer.verifiedEmail,
        strikes: customer.strikes,
        blocked: customer.blocked,
      },
      bookings: bookings.map((b) => ({
        id: b.id,
        reference: b.reference,
        status: b.status,
        startTime: b.startTime.toISOString(),
        endTime: b.endTime.toISOString(),
        totalDurationMinutes: b.totalDurationMinutes,
        totalPriceCents: b.totalPriceCents,
        notes: b.notes,
        internalNotes: b.internalNotes,
        staff: b.staff,
        items: b.items,
      })),
    };
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
      <AccountDashboard
        initialData={initialData}
        serverNowIso={new Date().toISOString()}
        clerkEnabled={Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)}
      />
    </div>
  );
}
