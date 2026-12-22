import Link from "next/link";
import { ArrowUpRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { SALON_CONFIG } from "@/lib/config/salon";
import { cn } from "@/lib/utils";

/**
 * Compact, mobile-friendly "Visit Us" section with responsive Google Map.
 */
export function VisitAndBookSection() {
  return (
    <section className="bg-surface-soft/80 py-4 sm:py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Card tone="white" className="p-3.5 sm:p-7">
          <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
            {/* Left: Contact & Hours */}
            <div className="space-y-4 lg:col-span-5">
              <div>
                <h2 className="font-display text-2xl font-semibold text-text sm:text-4xl">
                  Visit Us
                </h2>
                <p className="mt-0.5 text-xs text-text-muted sm:text-sm">
                  Pickerington, Reynoldsburg, Canal Winchester &amp; Columbus.
                </p>
              </div>

              <div className="space-y-2 text-xs sm:text-sm">
                <a
                  href={SALON_CONFIG.googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-start justify-between gap-2 text-text hover:underline"
                >
                  <span className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-text sm:h-4 sm:w-4" aria-hidden="true" />
                    <span>{SALON_CONFIG.address.full}</span>
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-text-muted" aria-hidden="true" />
                </a>

                <a
                  href={SALON_CONFIG.phone.href}
                  className="flex items-center gap-2 text-text hover:underline"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0 text-text sm:h-4 sm:w-4" aria-hidden="true" />
                  <span>{SALON_CONFIG.phone.display}</span>
                </a>

                <a
                  href={SALON_CONFIG.email.href}
                  className="flex items-center gap-2 text-text hover:underline"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0 text-text sm:h-4 sm:w-4" aria-hidden="true" />
                  <span>{SALON_CONFIG.email.display}</span>
                </a>
              </div>

              <div className="space-y-2 border-t border-border pt-3">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-text sm:text-sm">
                  <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                  <span>Working Hours</span>
                </h3>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] sm:block sm:space-y-1 sm:text-sm">
                  {SALON_CONFIG.weeklyHours.map((h) => (
                    <div key={h.day} className="flex items-center justify-between gap-2 sm:gap-4">
                      <dt className="font-medium text-text">{h.day.slice(0, 3)}<span className="hidden sm:inline">{h.day.slice(3)}</span></dt>
                      <dd className="text-text-muted">{h.label}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <Link href="/book" className={cn(buttonVariants({ variant: "primary", size: "sm" }))}>
                  Book an appointment
                </Link>
                <a
                  href={SALON_CONFIG.googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
                >
                  Directions
                </a>
              </div>
            </div>

            {/* Right: Responsive Map */}
            <div className="lg:col-span-7">
              <div className="relative h-[165px] w-full overflow-hidden rounded-2xl border border-border bg-surface-soft sm:h-[300px]">
                <iframe
                  title="MK Salon & Spa Pickerington Location Map"
                  src="https://www.openstreetmap.org/export/embed.html?bbox=-82.7465897%2C39.899118%2C-82.7265897%2C39.913118&layer=mapnik&marker=39.906118%2C-82.7365897"
                  className="h-full w-full border-0 block"
                />
                <a
                  href={SALON_CONFIG.googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="absolute bottom-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-medium text-text shadow-md hover:bg-white"
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open in Google Maps</span>
                </a>
              </div>
              <p className="mt-2 text-[11px] text-text-muted sm:text-xs">
                {SALON_CONFIG.amenities.join(" · ")}
              </p>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
