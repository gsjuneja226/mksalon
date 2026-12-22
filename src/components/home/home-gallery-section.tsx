"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { X } from "lucide-react";
import { Sparkle } from "@/components/brand/sparkle";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface HomeGalleryTile {
  id: string;
  title: string;
  category: string;
  imageUrl: string | null;
  altText: string;
  caption: string | null;
}

/**
 * Centered "Our Gallery" 4-column grid matching pasted Image 1.
 */
export function HomeGallerySection({ items }: { items: HomeGalleryTile[] }) {
  const [active, setActive] = React.useState<HomeGalleryTile | null>(null);

  return (
    <section className="mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-8 lg:px-8 lg:py-12">
      <div className="text-center space-y-0.5">
        <h2 className="font-display text-2xl font-semibold text-text sm:text-4xl">
          Our Gallery
        </h2>
        <p className="text-xs text-text-muted sm:text-sm">
          See our work come to life—explore the gallery now!
        </p>
      </div>

      <div className="mt-3.5 grid grid-cols-4 gap-1.5 sm:mt-8 sm:gap-4">
        {items.slice(0, 8).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActive(item)}
            className="group relative aspect-square w-full overflow-hidden rounded-xl border border-border bg-surface-soft text-left transition-shadow hover:shadow-[var(--shadow-soft)] cursor-pointer sm:aspect-[4/3] sm:rounded-2xl"
          >
            {item.imageUrl ? (
              <Image
                src={item.imageUrl}
                alt={item.altText}
                fill
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-surface-soft via-blush/45 to-white p-4 text-center">
                <Sparkle size={18} className="text-brand/70" />
                <p className="mt-2 font-display text-lg font-medium text-brand sm:text-xl">
                  {item.title}
                </p>
                <p className="text-[11px] text-text-muted">{item.category}</p>
              </div>
            )}
          </button>
        ))}
      </div>

      <div className="mt-4 text-center sm:mt-8">
        <Link
          href="/gallery"
          className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "sm:h-10 sm:px-5")}
        >
          Explore full gallery
        </Link>
      </div>

      {active && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setActive(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xl rounded-[24px] bg-background p-6 shadow-2xl"
          >
            <button
              type="button"
              aria-label="Close"
              onClick={() => setActive(null)}
              className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-brand"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="overflow-hidden rounded-2xl bg-surface-soft">
              {active.imageUrl ? (
                <Image
                  src={active.imageUrl}
                  alt={active.altText}
                  width={900}
                  height={675}
                  className="max-h-[65vh] w-full object-cover"
                />
              ) : null}
              <div className="p-5">
                <p className="font-display text-2xl font-medium text-brand">
                  {active.title}
                </p>
                {active.caption && (
                  <p className="mt-1 text-sm text-text-muted">{active.caption}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
