import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { SALON_CONFIG } from "@/lib/config/salon";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Cancellation Policy",
  description: `Cancellation, rescheduling, late arrival, and in-salon payment policies at ${SALON_CONFIG.name} in ${SALON_CONFIG.address.city}.`,
};

export default function CancellationPolicyPage() {
  const { policies } = SALON_CONFIG;

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-medium text-brand sm:text-5xl">
          Cancellation &amp; Studio Policy
        </h1>
        <p className="text-sm text-text-muted sm:text-base">
          Clear, fair guidelines so every guest receives unhurried care at {SALON_CONFIG.name}.
        </p>
      </header>

      <div className="space-y-4">
        <Card tone="soft" className="p-5 sm:p-6 space-y-2">
          <h2 className="font-display text-2xl font-medium text-brand">
            24-Hour Cancellation &amp; Rescheduling
          </h2>
          <p className="text-sm leading-relaxed text-text-muted">
            We ask for at least <strong>{policies.cancellationHours} hours&apos; notice</strong> to cancel or reschedule your appointment. You can update your booking anytime from your confirmation link or{" "}
            <Link href="/account" className="font-medium text-brand underline underline-offset-4">
              My Account
            </Link>{" "}
            (up to {policies.maxReschedules} reschedules per booking).
          </p>
        </Card>

        <Card tone="white" className="p-5 sm:p-6 space-y-2">
          <h2 className="font-display text-2xl font-medium text-brand">
            Late Arrivals
          </h2>
          <p className="text-sm leading-relaxed text-text-muted">
            We hold a <strong>{policies.lateArrivalGraceMinutes}-minute grace period</strong>. If you are running behind, please call us at{" "}
            <a href={SALON_CONFIG.phone.href} className="font-medium text-brand underline underline-offset-4">
              {SALON_CONFIG.phone.display}
            </a>{" "}
            so we can do our best to accommodate your visit without delaying the next guest.
          </p>
        </Card>

        <Card tone="white" className="p-5 sm:p-6 space-y-2">
          <h2 className="font-display text-2xl font-medium text-brand">
            No-Shows
          </h2>
          <p className="text-sm leading-relaxed text-text-muted">
            Repeated missed appointments ({policies.maxNoShowStrikes} no-shows without notice) may require calling the salon directly to schedule future visits.
          </p>
        </Card>

        <Card tone="white" className="p-5 sm:p-6 space-y-2">
          <h2 className="font-display text-2xl font-medium text-brand">
            In-Salon Payment
          </h2>
          <p className="text-sm leading-relaxed text-text-muted">
            {policies.paymentNote}
          </p>
        </Card>
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
        <Link href="/book" className={cn(buttonVariants({ variant: "primary", size: "md" }))}>
          Book an appointment
        </Link>
        <Link href="/faq" className={cn(buttonVariants({ variant: "secondary", size: "md" }))}>
          View FAQs
        </Link>
      </div>
    </div>
  );
}
