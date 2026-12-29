"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import type { DemoService, ServiceCategorySlug } from "@/lib/data/demo-seed";
import { cn } from "@/lib/utils";

const TABS: { slug: "all" | ServiceCategorySlug; label: string }[] = [
  { slug: "all", label: "Featured" },
  { slug: "threading", label: "Threading" },
  { slug: "facials", label: "Facials" },
  { slug: "lashes", label: "Lashes" },
  { slug: "permanent-makeup", label: "PMU" },
  { slug: "massages", label: "Head Spa" },
];

const FEATURED_SLUGS = [
  "eyebrow-threading",
  "eyebrow-lamination-tint",
  "lash-lift-tint",
  "hydra-facial",
  "microblading-eyebrows",
  "deluxe-japanese-head-spa",
  "back-neck-massage",
];

const SERVICE_IMAGES: Record<string, string> = {
  "eyebrow-threading": "/images/salon/brows-3.jpg",
  "eyebrow-lamination-tint": "/images/salon/brows-2.jpg",
  "eyebrow-tint": "/images/salon/brows-2.jpg",
  "henna-eyebrow": "/images/salon/brows-2.jpg",
  "upper-lip-threading": "/images/salon/brows-1.jpg",
  "full-face-threading": "/images/salon/brows-3.jpg",
  "cluster-eyelash-extensions": "/images/salon/lash-extensions-classic.jpg",
  "lash-lift-tint": "/images/salon/lash-lift-before-after.jpg",
  "eyelash-tint": "/images/salon/lash-lift-before-after.jpg",
  "lash-refill": "/images/salon/lash-extensions-classic.jpg",
  "basic-facial": "/images/salon/facial-treatment-room.jpg",
  "acne-facial": "/images/salon/facial-1.jpg",
  "hydra-facial": "/images/salon/hydrafacial-treatment.jpg",
  "anti-ageing-facial": "/images/salon/hydrafacial-treatment.jpg",
  "micro-needling-facial": "/images/salon/bb-glow-facial.jpg",
  "microblading-eyebrows": "/images/salon/pmu-1.jpg",
  "lip-blush": "/images/salon/pmu-1.jpg",
  "permanent-eyeliner": "/images/salon/pmu-1.jpg",
  "deluxe-japanese-head-spa": "/images/salon/headspa-1.jpg",
  "japanese-head-massage": "/images/salon/headspa-1.jpg",
  "express-head-massage": "/images/salon/headspa-1.jpg",
  "back-neck-massage": "/images/salon/headspa-1.jpg",
  "hair-oil-massage": "/images/salon/headspa-1.jpg",
};

function getServiceImage(srv: DemoService): string {
  if (SERVICE_IMAGES[srv.slug]) return SERVICE_IMAGES[srv.slug];
  if (srv.categorySlug === "threading") {
    return "/images/salon/brows-1.jpg";
  }
  if (srv.categorySlug === "permanent-makeup") {
    return "/images/salon/pmu-1.jpg";
  }
  if (srv.categorySlug === "massages") {
    return "/images/salon/headspa-1.jpg";
  }
  if (srv.categorySlug === "lashes") return "/images/salon/lash-extensions-classic.jpg";
  if (srv.categorySlug === "facials" || srv.categorySlug === "addons") {
    return "/images/salon/hydrafacial-treatment.jpg";
  }
  return "/images/salon/facial-treatment-room.jpg";
}

export function HomeServicesGrid({ services }: { services: DemoService[] }) {
  const [selected, setSelected] = React.useState<"all" | ServiceCategorySlug>("all");

  // Show 7 featured tiles across all specialties (including PMU & Head Spa) + 8th "All services ->" tile
  const curated = FEATURED_SLUGS.map((slug) => services.find((s) => s.slug === slug)).filter(
    (s): s is DemoService => Boolean(s)
  );
  const visible =
    selected === "all"
      ? (curated.length >= 7 ? curated.slice(0, 7) : services.slice(0, 7))
      : services.filter((s) => s.categorySlug === selected).slice(0, 7);

  return (
    <div className="space-y-5">
      {/* Header row matching iPhone screenshot: "Book a service" + right-aligned pill switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold text-text sm:text-4xl">
          Book a service
        </h2>

        <div className="inline-flex rounded-full border border-border bg-surface-soft p-0.5">
          {TABS.map((tab) => {
            const active = selected === tab.slug;
            return (
              <button
                key={tab.slug}
                type="button"
                onClick={() => setSelected(tab.slug)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer sm:px-4 sm:py-1.5 sm:text-sm",
                  active
                    ? "border border-text bg-white text-text shadow-xs"
                    : "text-text-muted hover:text-text"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4-column grid on iPhone & desktop (2 rows of 4, 8th tile = All services ->) */}
      <div className="grid grid-cols-4 gap-2.5 sm:gap-5">
        {visible.map((srv) => (
          <Link
            key={srv.id}
            href={`/book?service=${srv.slug}`}
            className="group flex flex-col items-center text-center"
          >
            <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-border/70 bg-surface-soft transition-transform duration-300 group-hover:scale-[1.02] sm:rounded-2xl">
              <Image
                src={getServiceImage(srv)}
                alt={srv.name}
                fill
                sizes="(max-width: 768px) 25vw, 240px"
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
            </div>
            <span className="mt-1.5 line-clamp-2 text-[11px] font-medium leading-tight text-text group-hover:text-brand sm:mt-2 sm:text-sm">
              {srv.name}
            </span>
          </Link>
        ))}

        {/* 8th tile: All services -> */}
        <Link
          href="/services"
          className="group flex flex-col items-center text-center"
        >
          <div className="flex aspect-square w-full items-center justify-center rounded-xl border border-border bg-surface-soft text-text transition-colors group-hover:bg-blush/50 sm:rounded-2xl">
            <ArrowRight className="h-5 w-5 text-brand transition-transform group-hover:translate-x-0.5 sm:h-6 sm:w-6" />
          </div>
          <span className="mt-1.5 text-[11px] font-medium leading-tight text-text group-hover:text-brand sm:mt-2 sm:text-sm">
            All services
          </span>
        </Link>
      </div>
    </div>
  );
}
