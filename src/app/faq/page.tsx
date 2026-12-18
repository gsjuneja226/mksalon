import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SALON_CONFIG } from "@/lib/config/salon";
import { getPublicFaqs } from "@/lib/db/public-data";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "FAQ & Policies",
  description: "Frequently asked questions, cancellation policy, late arrival grace period, and booking guidelines at MK Salon & Spa.",
};

export const dynamic = "force-dynamic";

export default async function FaqPage() {
  const faqs = await getPublicFaqs();

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:space-y-12 sm:px-6 sm:py-14 lg:px-8">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-medium text-text sm:text-5xl">
          FAQ &amp; studio policies
        </h1>
        <p className="text-sm text-text-muted sm:text-base">
          Everything you need to know before your visit—from preparation tips to our 24-hour cancellation window.
        </p>
      </header>

      <Card tone="blush" className="grid grid-cols-3 gap-3 p-4 sm:gap-6 sm:p-6">
        <div>
          <p className="text-[11px] font-medium text-text-muted sm:text-xs">Cancellation</p>
          <p className="mt-0.5 font-display text-lg font-semibold text-text sm:text-2xl">
            {SALON_CONFIG.policies.cancellationHours} hrs
          </p>
          <p className="mt-0.5 hidden text-xs text-text-muted sm:block">Free online cancel or reschedule</p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-text-muted sm:text-xs">Grace period</p>
          <p className="mt-0.5 font-display text-lg font-semibold text-text sm:text-2xl">
            {SALON_CONFIG.policies.lateArrivalGraceMinutes} min
          </p>
          <p className="mt-0.5 hidden text-xs text-text-muted sm:block">Afterward may require rescheduling</p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-text-muted sm:text-xs">Payments</p>
          <p className="mt-0.5 font-display text-lg font-semibold text-text sm:text-2xl">
            In-salon
          </p>
          <p className="mt-0.5 hidden text-xs text-text-muted sm:block">No card or deposit required online</p>
        </div>
      </Card>

      <div className="space-y-3 sm:space-y-4">
        {faqs.map((faq) => (
          <Card key={faq.id} tone="white" className="p-4 sm:p-6">
            <p className="text-[11px] font-medium text-text-muted">{faq.category}</p>
            <h2 className="mt-1 font-display text-xl font-medium text-text sm:text-2xl">
              {faq.question}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-text-muted sm:text-sm">
              {faq.answer}
            </p>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface-soft p-5 sm:p-7">
        <div>
          <h2 className="font-display text-xl font-medium text-text sm:text-2xl">
            Still have a question?
          </h2>
          <p className="text-xs text-text-muted sm:text-sm">
            Call or visit our Pickerington studio directly.
          </p>
        </div>
        <div className="flex gap-2.5">
          <Link href="/contact" className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}>
            Contact us
          </Link>
          <Link href="/book" className={cn(buttonVariants({ variant: "primary", size: "sm" }))}>
            Book now
          </Link>
        </div>
      </div>
    </div>
  );
}
