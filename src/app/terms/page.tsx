import type { Metadata } from "next";
import { SALON_CONFIG } from "@/lib/config/salon";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: `Booking terms and studio policies for ${SALON_CONFIG.name}.`,
};

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <h1 className="font-display text-5xl font-medium text-brand">Terms of Service</h1>
      <p className="text-sm text-text-muted">Effective date: December 2026</p>

      <section className="space-y-3 text-sm leading-relaxed text-text">
        <h2 className="font-display text-2xl font-medium text-brand pt-4">
          1. Appointments &amp; verification
        </h2>
        <p className="text-text-muted">
          All online bookings require email verification via a one-time 6-digit code. All service fees are paid in person at {SALON_CONFIG.name} after your visit.
        </p>

        <h2 className="font-display text-2xl font-medium text-brand pt-4">
          2. Cancellations &amp; late arrivals
        </h2>
        <p className="text-text-muted">
          Please cancel or reschedule at least {SALON_CONFIG.policies.cancellationHours} hours before your scheduled time. We offer a {SALON_CONFIG.policies.lateArrivalGraceMinutes}-minute grace period for late arrivals; repeated no-shows ({SALON_CONFIG.policies.maxNoShowStrikes} strikes) may require booking by phone.
        </p>
      </section>
    </article>
  );
}
