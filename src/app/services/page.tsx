import type { Metadata } from "next";
import Link from "next/link";
import { Sparkle } from "@/components/brand/sparkle";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SALON_CONFIG } from "@/lib/config/salon";
import { getPublicCategories, getPublicServices } from "@/lib/db/public-data";
import { cn, formatCurrency, formatDuration } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Services",
  description: `Explore brow threading, brow lamination, classic and volume lash extensions, lash lifts, and restorative facials at ${SALON_CONFIG.name} in ${SALON_CONFIG.address.city}.`,
};

export const dynamic = "force-dynamic";

export default async function ServicesPage() {
  const [categories, services] = await Promise.all([
    getPublicCategories(),
    getPublicServices(),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-16 px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <header className="max-w-2xl space-y-4">
        <h1 className="font-display text-5xl font-medium text-brand sm:text-6xl">
          Service menu
        </h1>
        <p className="text-base text-text-muted sm:text-lg">
          Every treatment is tailored to your features and skin barrier. {SALON_CONFIG.policies.paymentNote}
        </p>
        <div className="flex flex-wrap gap-2 pt-2">
          {categories.map((cat) => (
            <a
              key={cat.slug}
              href={`#${cat.slug}`}
              className="rounded-full border border-border bg-surface-soft px-4 py-1.5 text-sm font-medium text-brand transition-colors hover:bg-blush/60"
            >
              {cat.name}
            </a>
          ))}
        </div>
      </header>

      <div className="space-y-16">
        {categories.map((cat) => {
          const items = services.filter((s) => s.categorySlug === cat.slug);
          return (
            <section key={cat.slug} id={cat.slug} className="scroll-mt-24 space-y-6">
              <div className="flex flex-col justify-between gap-2 border-b border-border pb-4 sm:flex-row sm:items-end">
                <div>
                  <h2 className="font-display text-3xl font-medium text-brand sm:text-4xl">
                    {cat.name}
                  </h2>
                  <p className="mt-1 text-sm text-text-muted">{cat.summary}</p>
                </div>
                <span className="text-xs text-text-muted">
                  {items.length} treatments
                </span>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                {items.map((srv) => (
                  <Card
                    key={srv.id}
                    tone="white"
                    className="flex flex-col justify-between p-6 hover:shadow-[var(--shadow-soft)]"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <Link
                            href={`/services/${srv.slug}`}
                            className="font-display text-2xl font-medium text-brand hover:underline underline-offset-4"
                          >
                            {srv.name}
                          </Link>
                          <p className="mt-0.5 text-xs text-text-muted">
                            {formatDuration(srv.durationMinutes)}
                            {srv.isDemoPrice ? " · Demo rate" : ""}
                          </p>
                        </div>
                        <span className="text-lg font-medium text-brand">
                          {formatCurrency(srv.priceCents)}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-text-muted">
                        {srv.shortDescription}
                      </p>
                      {srv.featured && (
                        <Badge variant="blush">
                          <Sparkle size={11} />
                          <span>Guest favorite</span>
                        </Badge>
                      )}
                    </div>

                    <div className="mt-6 flex items-center justify-between gap-3 pt-4 border-t border-border/70">
                      <Link
                        href={`/services/${srv.slug}`}
                        className="text-sm font-medium text-brand hover:underline underline-offset-4"
                      >
                        Treatment details
                      </Link>
                      <Link
                        href={`/book?service=${srv.slug}`}
                        className={cn(buttonVariants({ variant: "primary", size: "sm" }))}
                      >
                        Book now
                      </Link>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
