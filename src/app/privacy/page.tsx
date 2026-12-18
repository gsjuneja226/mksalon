import type { Metadata } from "next";
import { SALON_CONFIG } from "@/lib/config/salon";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `Privacy policy and CCPA data rights for ${SALON_CONFIG.name}.`,
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <h1 className="font-display text-5xl font-medium text-brand">Privacy Policy</h1>
      <p className="text-sm text-text-muted">Effective date: December 2026</p>

      <section className="space-y-3 text-sm leading-relaxed text-text">
        <h2 className="font-display text-2xl font-medium text-brand pt-4">
          1. Information we collect
        </h2>
        <p className="text-text-muted">
          When you book an appointment or sign in to {SALON_CONFIG.name}, we collect your name, email address, optional phone number, and appointment notes. We do not collect or store payment card numbers or bank details online.
        </p>

        <h2 className="font-display text-2xl font-medium text-brand pt-4">
          2. How we use your information
        </h2>
        <p className="text-text-muted">
          Your email address is used to send one-time verification codes, appointment confirmations, calendar invites, 24-hour reminders, and waitlist notifications when you request them.
        </p>

        <h2 className="font-display text-2xl font-medium text-brand pt-4">
          3. Your privacy rights (CCPA)
        </h2>
        <p className="text-text-muted">
          You may view, export, or request deletion of your personal profile data anytime from your Account page or by emailing {SALON_CONFIG.email.display}.
        </p>
      </section>
    </article>
  );
}
