"use client";

import * as React from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn, formatCurrency, formatDuration } from "@/lib/utils";
import type { DemoService } from "@/lib/data/demo-seed";

interface CategoryItem {
  slug: string;
  name: string;
  summary: string;
}

export function ServicesMenuClient({
  categories,
  services,
}: {
  categories: CategoryItem[];
  services: DemoService[];
}) {
  const [activeCategory, setActiveCategory] = React.useState<string>(
    categories[0]?.slug ?? "all"
  );

  const visibleCategories =
    activeCategory === "all"
      ? categories
      : categories.filter((c) => c.slug === activeCategory);

  return (
    <div className="space-y-5 sm:space-y-8">
      {/* Wrapped category pills (no horizontal scrollbar) */}
      <div className="flex flex-wrap gap-1.5 sm:gap-2">
        {categories.map((cat) => (
          <button
            key={cat.slug}
            type="button"
            onClick={() => setActiveCategory(cat.slug)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer sm:px-4 sm:py-1.5 sm:text-sm",
              activeCategory === cat.slug
                ? "border-brand bg-brand text-white"
                : "border-border bg-surface-soft text-text-muted hover:text-brand"
            )}
          >
            {cat.name}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setActiveCategory("all")}
          className={cn(
            "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer sm:px-4 sm:py-1.5 sm:text-sm",
            activeCategory === "all"
              ? "border-brand bg-brand text-white"
              : "border-border bg-surface-soft text-text-muted hover:text-brand"
          )}
        >
          All ({services.length})
        </button>
      </div>

      <div className="space-y-6 sm:space-y-10">
        {visibleCategories.map((cat) => {
          const items = services.filter((s) => s.categorySlug === cat.slug);
          return (
            <section key={cat.slug} id={cat.slug} className="scroll-mt-24 space-y-2.5 sm:space-y-4">
              <div className="flex items-baseline justify-between gap-2 border-b border-border pb-2">
                <div>
                  <h2 className="font-display text-xl font-medium text-brand sm:text-3xl">
                    {cat.name}
                  </h2>
                  <p className="hidden text-xs text-text-muted sm:block">{cat.summary}</p>
                </div>
                <span className="text-xs text-text-muted shrink-0">
                  {items.length} services
                </span>
              </div>

              <div className="grid gap-2 sm:gap-3 md:grid-cols-2">
                {items.map((srv) => (
                  <div
                    key={srv.id}
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-border bg-background px-3 py-2 transition-shadow hover:shadow-[var(--shadow-subtle)] sm:rounded-2xl sm:p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/services/${srv.slug}`}
                        className="block truncate font-display text-base font-medium text-brand hover:underline underline-offset-4 sm:text-xl"
                      >
                        {srv.name}
                      </Link>
                      <p className="text-[11px] text-text-muted sm:mt-0.5 sm:text-xs">
                        {formatDuration(srv.durationMinutes)}
                        <span className="hidden sm:inline"> · {srv.shortDescription}</span>
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-semibold text-brand sm:text-base">
                        {formatCurrency(srv.priceCents)}
                      </span>
                      <Link
                        href={`/book?service=${srv.slug}`}
                        className={cn(
                          buttonVariants({ variant: "primary", size: "sm" }),
                          "h-7 px-2.5 text-xs sm:h-8 sm:px-3"
                        )}
                      >
                        Book
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
