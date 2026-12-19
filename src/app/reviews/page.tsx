import type { Metadata } from "next";
import Link from "next/link";
import { Star, ArrowUpRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SALON_CONFIG } from "@/lib/config/salon";
import { getPublicReviews } from "@/lib/db/public-data";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Reviews",
  description: "Read guest experiences at MK Salon & Spa for brows, lashes, and facials.",
};

export const dynamic = "force-dynamic";

export default async function ReviewsPage() {
  const reviews = await getPublicReviews();

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <header className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
        <div className="max-w-2xl space-y-3">
          <h1 className="font-display text-5xl font-medium text-brand sm:text-6xl">
            Client reviews
          </h1>
          <p className="text-base text-text-muted">
            Reflections from guests who visit us for brows, lashes, and skin care.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a
            href={SALON_CONFIG.googleReviewsUrl}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonVariants({ variant: "secondary", size: "md" }))}
          >
            <span>Leave a Google review</span>
            <ArrowUpRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
          </a>
          <Link href="/book" className={cn(buttonVariants({ variant: "primary", size: "md" }))}>
            Book your visit
          </Link>
        </div>
      </header>

      <div className="grid gap-6 md:grid-cols-3">
        {reviews.map((review) => (
          <Card key={review.id} tone="white" className="flex flex-col justify-between p-7">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 text-brand" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: review.rating }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-current" aria-hidden="true" />
                  ))}
                </div>
                {review.isSample && <Badge variant="default">Sample review</Badge>}
              </div>
              <p className="text-sm leading-relaxed text-text">
                &ldquo;{review.quote}&rdquo;
              </p>
            </div>
            <div className="mt-6 border-t border-border/70 pt-4">
              <p className="text-sm font-medium text-brand">{review.authorName}</p>
              <p className="text-xs text-text-muted">{review.serviceLabel}</p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
