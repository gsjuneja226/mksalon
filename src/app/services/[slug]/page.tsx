import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Sparkles } from "lucide-react";
import { Sparkle } from "@/components/brand/sparkle";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SALON_CONFIG } from "@/lib/config/salon";
import { getPublicServices } from "@/lib/db/public-data";
import { cn, formatCurrency, formatDuration } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const services = await getPublicServices();
  const service = services.find((s) => s.slug === slug);
  if (!service) {
    return { title: "Service not found" };
  }
  return {
    title: service.name,
    description: `${service.shortDescription} Book ${service.name} at ${SALON_CONFIG.name} in ${SALON_CONFIG.address.city}.`,
  };
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const services = await getPublicServices();
  const service = services.find((s) => s.slug === slug);

  if (!service) {
    notFound();
  }

  const related = services
    .filter((s) => s.categorySlug === service.categorySlug && s.id !== service.id)
    .slice(0, 2);

  return (
    <div className="mx-auto max-w-5xl space-y-14 px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <Link
        href="/services"
        className="inline-flex items-center gap-2 text-sm font-medium text-text-muted hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to all services</span>
      </Link>

      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Badge variant="blush">{service.categoryName}</Badge>
          <h1 className="font-display text-5xl font-medium text-brand sm:text-6xl">
            {service.name}
          </h1>
          <p className="text-base leading-relaxed text-text sm:text-lg">
            {service.description}
          </p>

          {service.whatToExpect.length > 0 && (
            <div className="space-y-3 pt-2">
              <h2 className="font-display text-2xl font-medium text-brand">
                What to expect &amp; prep
              </h2>
              <ul className="space-y-2.5">
                {service.whatToExpect.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-text-muted">
                    <Sparkle size={12} className="mt-1.5 text-brand" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <Card tone="blush" className="space-y-6 p-7 sm:p-8">
            <div className="flex items-baseline justify-between border-b border-blush-deep/60 pb-4">
              <div>
                <p className="text-xs text-text-muted">Service rate</p>
                <p className="font-display text-4xl font-medium text-brand">
                  {formatCurrency(service.priceCents)}
                </p>
                {service.isDemoPrice && (
                  <p className="text-[11px] text-text-muted">Demo rate · paid in salon</p>
                )}
              </div>
              <div className="text-right">
                <p className="text-xs text-text-muted">Duration</p>
                <p className="inline-flex items-center gap-1.5 text-base font-medium text-brand">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  <span>{formatDuration(service.durationMinutes)}</span>
                </p>
              </div>
            </div>

            <div className="space-y-2 text-sm text-text-muted">
              <p className="flex items-center gap-2 text-text font-medium">
                <Sparkles className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>In-salon payment only</span>
              </p>
              <p>{SALON_CONFIG.policies.paymentNote}</p>
            </div>

            <Link
              href={`/book?service=${service.slug}`}
              className={cn(buttonVariants({ variant: "primary", size: "lg" }), "w-full")}
            >
              Book {service.name}
            </Link>
          </Card>
        </div>
      </div>

      {related.length > 0 && (
        <section className="space-y-5 border-t border-border pt-10">
          <h2 className="font-display text-3xl font-medium text-brand">
            Pair it with
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            {related.map((item) => (
              <Card key={item.id} tone="soft" className="flex items-center justify-between gap-4 p-5">
                <div>
                  <Link
                    href={`/services/${item.slug}`}
                    className="font-display text-2xl font-medium text-brand hover:underline underline-offset-4"
                  >
                    {item.name}
                  </Link>
                  <p className="text-xs text-text-muted">
                    {formatDuration(item.durationMinutes)} · {formatCurrency(item.priceCents)}
                  </p>
                </div>
                <Link
                  href={`/book?service=${item.slug}`}
                  className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
                >
                  Book
                </Link>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
