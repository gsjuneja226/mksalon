import Link from "next/link";
import Image from "next/image";
import { Plus } from "lucide-react";
import { Sparkle } from "@/components/brand/sparkle";

const QUADRANTS = [
  {
    title: "Brows & PMU",
    subtitle: "Threading, lamination & powder brows",
    imageUrl: "/images/salon/pmu-1.jpg",
    href: "/services#permanent-makeup",
  },
  {
    title: "Lashes",
    subtitle: "Classic, volume & lifts",
    imageUrl: "/images/salon/lash-extensions-classic.jpg",
    href: "/services#lashes",
  },
  {
    title: "Facials",
    subtitle: "Restorative skin care",
    imageUrl: "/images/salon/hydrafacial-treatment.jpg",
    href: "/services#facials",
  },
  {
    title: "Head Spa",
    subtitle: "Japanese head spa & massages",
    imageUrl: "/images/salon/headspa-1.jpg",
    href: "/services#massages",
  },
];

/**
 * Compact 2x2 photo collage with centered rotated diamond badge ("OUR WORKS").
 */
export function OurWorksCollage() {
  return (
    <section aria-label="Our Works" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
      <div className="relative overflow-hidden rounded-2xl border border-border shadow-[var(--shadow-subtle)] sm:rounded-[24px]">
        <div className="grid grid-cols-2">
          {QUADRANTS.map((q) => (
            <Link
              key={q.title}
              href={q.href}
              className="group relative flex min-h-[135px] flex-col items-center justify-center overflow-hidden p-4 text-center text-white sm:min-h-[210px] sm:p-8"
            >
              <Image
                src={q.imageUrl}
                alt={q.title}
                fill
                sizes="50vw"
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-black/40 transition-colors group-hover:bg-black/30" />
              <div className="relative z-10 flex flex-col items-center">
                <span className="mb-1.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/60 bg-black/20 sm:mb-2.5 sm:h-9 sm:w-9">
                  <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                </span>
                <h3 className="font-display text-lg font-medium drop-shadow sm:text-3xl">
                  {q.title}
                </h3>
                <p className="hidden text-xs text-white/90 drop-shadow sm:block">{q.subtitle}</p>
              </div>
            </Link>
          ))}
        </div>

        {/* Centered rotated diamond badge */}
        <Link
          href="/gallery"
          aria-label="Explore our works gallery"
          className="absolute left-1/2 top-1/2 z-20 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 rotate-45 items-center justify-center rounded-md border-2 border-white bg-[#141414] text-white shadow-xl transition-transform hover:scale-105 sm:h-28 sm:w-28 sm:border-4"
        >
          <span className="-rotate-45 flex flex-col items-center gap-0.5 text-center">
            <Sparkle size={10} className="text-blush" />
            <span className="text-[10px] font-semibold tracking-wider uppercase sm:text-xs">
              OUR WORKS
            </span>
          </span>
        </Link>
      </div>
    </section>
  );
}
