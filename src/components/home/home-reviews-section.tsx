"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Star } from "lucide-react";
import { SALON_CONFIG } from "@/lib/config/salon";
import { cn } from "@/lib/utils";
import type { DemoReview } from "@/lib/data/demo-seed";

interface ReviewCardItem {
  id: string;
  authorName: string;
  dateLabel: string;
  rating: number;
  quote: string;
  avatarBg: string;
}

const AVATAR_COLORS = [
  "#7B9095",
  "#7C6354",
  "#2C4A4A",
  "#5F7373",
  "#8B6F70",
  "#3F6262",
];

function GoogleGIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.86c2.26-2.08 3.58-5.15 3.58-8.85Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.86-3c-1.07.72-2.44 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.27v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.25 14.27A7.2 7.2 0 0 1 4.88 12c0-.79.14-1.56.37-2.27V6.64H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.36l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.64l3.98 3.09c.95-2.85 3.61-4.96 6.75-4.96Z"
      />
    </svg>
  );
}

export function HomeReviewsSection({ reviews }: { reviews: DemoReview[] }) {
  const [paused, setPaused] = React.useState(false);

  const cards: ReviewCardItem[] = reviews.map((r, i) => ({
    id: r.id,
    authorName: r.authorName,
    dateLabel: r.dateLabel || "Verified Google Review",
    rating: r.rating,
    quote: r.quote,
    avatarBg: AVATAR_COLORS[i % AVATAR_COLORS.length],
  }));

  // Duplicate list for seamless continuous marquee loop (second set is aria-hidden)
  const track = [...cards, ...cards];

  return (
    <section className="overflow-hidden bg-surface-soft/90 py-5 sm:py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="text-center space-y-1">
          <h2 className="font-display text-2xl font-semibold text-text sm:text-4xl">
            Reviews
          </h2>
          <p className="text-xs font-semibold text-text sm:text-sm">
            Rated 5★ by 89 reviewers on Google
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-0.5 text-xs font-medium text-brand">
            <Link
              href="/reviews"
              className="underline underline-offset-4 hover:opacity-80"
            >
              Read all reviews
            </Link>
            <a
              href={SALON_CONFIG.googleReviewsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 underline underline-offset-4 hover:opacity-80"
            >
              <span>Leave a Google review</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>

      {/* Continuous auto-scrolling slider; pauses on hover or touch */}
      <div
        className="mt-4 w-full overflow-hidden sm:mt-6"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
      >
        <div
          className="animate-reviews-marquee gap-3 px-4 sm:gap-4"
          style={{ animationPlayState: paused ? "paused" : "running" }}
        >
          {track.map((item, idx) => (
            <article
              key={`${item.id}-${idx}`}
              aria-hidden={idx >= cards.length}
              className="flex w-[240px] shrink-0 flex-col justify-between rounded-2xl border border-border/80 bg-white p-3.5 shadow-[var(--shadow-subtle)] sm:w-[320px] sm:p-5"
            >
              <div className="space-y-2 sm:space-y-3">
                <div className="flex items-center gap-2">
                  <GoogleGIcon />
                  <div
                    className="flex items-center gap-0.5 text-[#F4B400]"
                    aria-label={`${item.rating} out of 5 stars`}
                  >
                    {Array.from({ length: item.rating }).map((_, sIdx) => (
                      <Star
                        key={sIdx}
                        className="h-3 w-3 fill-current sm:h-3.5 sm:w-3.5"
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                </div>

                <p className="line-clamp-3 text-xs leading-relaxed text-text sm:line-clamp-4 sm:text-sm">
                  {item.quote}
                </p>
              </div>

              <div className="mt-3 flex items-center gap-2 sm:mt-4 sm:gap-2.5">
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white sm:h-9 sm:w-9 sm:text-xs"
                  )}
                  style={{ backgroundColor: item.avatarBg }}
                  aria-hidden="true"
                >
                  {item.authorName.charAt(0).toUpperCase()}
                </span>
                <div>
                  <p className="text-xs font-semibold text-text sm:text-sm">
                    {item.authorName}
                  </p>
                  <p className="text-[11px] text-text-muted">{item.dateLabel}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
