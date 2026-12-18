"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SLIDES = [
  {
    id: "slide-1",
    image: "/images/salon/brows-1.jpg",
    title: "Brows & Threading",
    ctaHref: "/book",
  },
  {
    id: "slide-2",
    image: "/images/salon/lashes-1.jpg",
    title: "Lashes & Lifts",
    ctaHref: "/services#lashes",
  },
  {
    id: "slide-3",
    image: "/images/salon/facial-1.jpg",
    title: "Facials & Skin",
    ctaHref: "/services#facials",
  },
  {
    id: "slide-4",
    image: "/images/salon/studio-1.jpg",
    title: "Pickerington, OH",
    ctaHref: "/book",
  },
];

export function HeroSlider() {
  const [index, setIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const touchStartX = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (paused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [paused]);

  const prev = () => setIndex((i) => (i - 1 + SLIDES.length) % SLIDES.length);
  const next = () => setIndex((i) => (i + 1) % SLIDES.length);

  return (
    <section
      aria-label="Featured treatments"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
        if (Math.abs(delta) > 40) {
          if (delta < 0) next();
          else prev();
        }
        touchStartX.current = null;
      }}
      className="mx-auto max-w-6xl pb-4 sm:px-6 lg:px-8 lg:pt-3 lg:pb-6"
    >
      <div className="relative h-[280px] w-full overflow-hidden rounded-none border-y border-border bg-surface-soft sm:h-[380px] sm:border lg:h-[460px]">
        {/* Horizontal sliding track */}
        <div
          className="flex h-full w-full transition-transform duration-700 ease-out"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {SLIDES.map((slide, idx) => (
            <div key={slide.id} className="relative h-full w-full shrink-0">
              <Image
                src={slide.image}
                alt={slide.title}
                fill
                priority={idx === 0}
                sizes="(max-width: 768px) 100vw, 1152px"
                className="object-cover"
              />
            </div>
          ))}
        </div>

        {/* Light bottom gradient for contrast */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />

        {/* Small bottom-left title + Book button (no big box) */}
        <div className="absolute bottom-4 left-4 z-20 flex flex-wrap items-center gap-3 sm:bottom-6 sm:left-6">
          <h1 className="font-display text-2xl font-medium text-white drop-shadow sm:text-4xl">
            {SLIDES[index].title}
          </h1>
          <Link
            href={SLIDES[index].ctaHref}
            className={cn(
              buttonVariants({ variant: "primary", size: "sm" }),
              "bg-white text-text hover:bg-white/90 shadow-sm"
            )}
          >
            Book now
          </Link>
        </div>

        {/* Desktop prev/next arrows */}
        <button
          type="button"
          aria-label="Previous slide"
          onClick={prev}
          className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 h-9 w-9 items-center justify-center rounded-full bg-white/85 text-text shadow hover:bg-white cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Next slide"
          onClick={next}
          className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 h-9 w-9 items-center justify-center rounded-full bg-white/85 text-text shadow hover:bg-white cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        {/* Bottom-right dots */}
        <div className="absolute bottom-5 right-4 z-20 flex items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1 backdrop-blur-xs sm:bottom-6 sm:right-6">
          {SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Slide ${idx + 1}`}
              onClick={() => setIndex(idx)}
              className={cn(
                "h-1.5 rounded-full transition-all cursor-pointer",
                idx === index ? "w-5 bg-white" : "w-1.5 bg-white/50"
              )}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
