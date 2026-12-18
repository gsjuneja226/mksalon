import crypto from "crypto";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { getCurrentCustomer } from "@/lib/auth/customer-session";
import { ManageBookingClient } from "@/components/booking/manage-booking-client";

export const dynamic = "force-dynamic";

export default async function ManageBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ id }, { token }] = await Promise.all([params, searchParams]);
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      staff: { select: { name: true } },
      items: true,
    },
  });

  if (!booking) {
    notFound();
  }

  const customer = await getCurrentCustomer();
  const tokenValid =
    Boolean(token && booking.manageTokenHash) &&
    crypto.createHash("sha256").update(token!).digest("hex") === booking.manageTokenHash;

  if (!tokenValid && (!customer || customer.id !== booking.customerId)) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <ManageBookingClient
        token={token}
        booking={{
          id: booking.id,
          reference: booking.reference,
          status: booking.status,
          startTime: booking.startTime.toISOString(),
          endTime: booking.endTime.toISOString(),
          proposedStartTime: booking.proposedStartTime?.toISOString() || null,
          totalDurationMinutes: booking.totalDurationMinutes,
          totalPriceCents: booking.totalPriceCents,
          rescheduleCount: booking.rescheduleCount,
          staffName: booking.staff?.name || null,
          serviceIds: booking.items.map((i) => i.serviceId),
          servicesLabel: booking.items.map((i) => i.serviceNameSnapshot).join(" + "),
        }}
      />
    </div>
  );
}
