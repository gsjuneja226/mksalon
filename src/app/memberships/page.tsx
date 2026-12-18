import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MEMBERSHIP_PLANS } from "@/lib/data/demo-seed";
import { SALON_CONFIG } from "@/lib/config/salon";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Memberships & Packages",
  description: `Explore monthly unlimited combos and 5-session packages at ${SALON_CONFIG.name} in Pickerington, OH.`,
};

export default function MembershipsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
      <section className="space-y-8">
        <header className="max-w-2xl space-y-3">
          <Badge variant="blush">Memberships &amp; Packages</Badge>
          <h1 className="font-display text-4xl font-medium text-text sm:text-6xl">
            Memberships &amp; Combos
          </h1>
          <p className="text-sm text-text-muted sm:text-base">
            Save on your regular brow, lash, and facial routine with unlimited monthly combos or 5-session packages. Enroll and pay in person at our Pickerington salon.
          </p>
        </header>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {MEMBERSHIP_PLANS.map((plan) => (
            <Card
              key={plan.id}
              tone="white"
              className="flex flex-col justify-between p-6 hover:shadow-[var(--shadow-soft)]"
            >
              <div className="space-y-4">
                <div className="space-y-1">
                  <h2 className="font-display text-2xl font-medium text-text">
                    {plan.name}
                  </h2>
                  <p className="font-display text-4xl font-semibold text-text">
                    {plan.priceLabel}
                  </p>
                  <p className="text-xs text-text-muted">{plan.cadence}</p>
                </div>

                {(plan.savingNote || plan.validityNote) && (
                  <div className="flex flex-wrap gap-1.5">
                    {plan.savingNote && (
                      <Badge variant="success">{plan.savingNote}</Badge>
                    )}
                    {plan.validityNote && (
                      <Badge variant="default">{plan.validityNote}</Badge>
                    )}
                  </div>
                )}

                <ul className="space-y-2 border-t border-border pt-4 text-sm text-text">
                  {plan.includedServices.map((srv) => (
                    <li key={srv} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-text" aria-hidden="true" />
                      <span>{srv}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-2">
                <Link
                  href={`/book?notes=${encodeURIComponent(`Interested in ${plan.name} (${plan.priceLabel})`)}`}
                  className={cn(buttonVariants({ variant: "primary", size: "md" }), "w-full")}
                >
                  Reserve in salon
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
