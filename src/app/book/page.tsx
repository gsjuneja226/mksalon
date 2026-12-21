import type { Metadata } from "next";
import { BookingWizard } from "@/components/booking/booking-wizard";
import { getCurrentCustomer } from "@/lib/auth/customer-session";
import { getPublicServices, getPublicStoreStatus } from "@/lib/db/public-data";

export const metadata: Metadata = {
  title: "Book an Appointment",
  description: "Reserve your brow, lash, or facial appointment at MK Salon & Spa with instant email verification.",
};

export const dynamic = "force-dynamic";

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string; email?: string; notes?: string }>;
}) {
  const [{ service, email, notes }, services, storeStatus, customer] =
    await Promise.all([
      searchParams,
      getPublicServices(),
      getPublicStoreStatus(),
      getCurrentCustomer(),
    ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
      <BookingWizard
        services={services}
        storeStatus={storeStatus}
        initialCustomer={
          customer
            ? {
                id: customer.id,
                email: customer.email,
                name: customer.name,
                phone: customer.phone,
                verifiedEmail: customer.verifiedEmail,
                blocked: customer.blocked,
              }
            : null
        }
        preselectedServiceSlug={service}
        prefillEmail={email}
        prefillNotes={notes}
        clerkEnabled={Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)}
      />
    </div>
  );
}
