"use client";

import * as React from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { Sparkle } from "@/components/brand/sparkle";
import { cn } from "@/lib/utils";

export interface GalleryItem {
  id: string;
  title: string;
  category: string;
  imageUrl: string | null;
  altText: string;
  caption: string | null;
  aspect?: "tall" | "square" | "wide";
}

const CATEGORIES = ["All", "Brows", "Lashes", "Facials", "Studio"];

export function GalleryGrid({ items }: { items: GalleryItem[] }) {
  const [selectedCategory, setSelectedCategory] = React.useState("All");
  const [activeItem, setActiveItem] = React.useState<GalleryItem | null>(null);

  const filtered =
    selectedCategory === "All"
      ? items
      : items.filter((item) => item.category === selectedCategory);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveItem(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="space-y-5 sm:space-y-8">
      <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:px-4 sm:text-sm",
              selectedCategory === cat
                ? "border-brand bg-brand text-white"
                : "border-border bg-surface-soft text-text-muted hover:text-brand"
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
        {filtered.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveItem(item)}
            className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface-soft text-left transition-shadow hover:shadow-[var(--shadow-soft)] cursor-pointer sm:rounded-[24px]"
          >
            {item.imageUrl ? (
              <div className="relative aspect-[4/3] w-full overflow-hidden">
                <Image
                  src={item.imageUrl}
                  alt={item.altText}
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 33vw"
                  loading="lazy"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>
            ) : (
              <div className="flex aspect-[4/3] flex-col items-center justify-center bg-gradient-to-br from-surface-soft via-blush/40 to-surface-soft p-4 text-center sm:p-8">
                <Sparkle size={20} className="text-brand/70" />
                <p className="mt-2 font-display text-lg font-medium text-brand sm:text-2xl">
                  {item.title}
                </p>
                <p className="mt-0.5 text-[11px] text-text-muted">{item.category}</p>
              </div>
            )}
            <div className="p-2.5 sm:p-4 bg-background">
              <p className="truncate text-xs font-medium text-brand sm:text-sm">{item.title}</p>
              {item.caption && (
                <p className="mt-0.5 hidden line-clamp-2 text-xs text-text-muted sm:block">
                  {item.caption}
                </p>
              )}
            </div>
          </button>
        ))}
      </div>

      {activeItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.title}
          onClick={() => setActiveItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl overflow-hidden rounded-[28px] bg-background p-6 shadow-2xl"
          >
            <button
              type="button"
              aria-label="Close lightbox"
              onClick={() => setActiveItem(null)}
              className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-brand hover:bg-surface-soft cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            {activeItem.imageUrl ? (
              <Image
                src={activeItem.imageUrl}
                alt={activeItem.altText}
                width={900}
                height={700}
                className="max-h-[70vh] w-full rounded-2xl object-contain bg-surface-soft"
              />
            ) : (
              <div className="flex h-72 flex-col items-center justify-center rounded-2xl bg-blush/50 p-8 text-center">
                <Sparkle size={28} className="text-brand" />
                <p className="mt-3 font-display text-3xl font-medium text-brand">
                  {activeItem.title}
                </p>
              </div>
            )}
            <div className="pt-4">
              <p className="font-display text-2xl font-medium text-brand">
                {activeItem.title}
              </p>
              {activeItem.caption && (
                <p className="mt-1 text-sm text-text-muted">{activeItem.caption}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
