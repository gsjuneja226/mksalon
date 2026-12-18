import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Phone, Mail, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { SALON_CONFIG } from "@/lib/config/salon";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Contact",
  description: `Contact ${SALON_CONFIG.name} in ${SALON_CONFIG.address.city}, ${SALON_CONFIG.address.state}. Call, email, or visit us.`,
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
      <header className="max-w-2xl space-y-3">
        <h1 className="font-display text-5xl font-medium text-text sm:text-6xl">
          Visit or call us
        </h1>
        <p className="text-base text-text-muted">
          Have a question about a treatment, skin sensitivity, or walk-in availability? Reach us by phone, email, or stop by our Pickerington studio.
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <Card tone="white" className="space-y-5 p-7 sm:p-9">
          <h2 className="font-display text-3xl font-medium text-text">
            Studio details
          </h2>
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-text" aria-hidden="true" />
              <div>
                <p className="font-medium text-text">Address</p>
                <a
                  href={SALON_CONFIG.googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-text-muted hover:text-text underline underline-offset-4"
                >
                  {SALON_CONFIG.address.full}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-text" aria-hidden="true" />
              <div>
                <p className="font-medium text-text">Phone</p>
                <a href={SALON_CONFIG.phone.href} className="text-text-muted hover:text-text">
                  {SALON_CONFIG.phone.display}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-text" aria-hidden="true" />
              <div>
                <p className="font-medium text-text">Email</p>
                <a href={SALON_CONFIG.email.href} className="text-text-muted hover:text-text">
                  {SALON_CONFIG.email.display}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-text" aria-hidden="true" />
              <div>
                <p className="font-medium text-text">Hours</p>
                <p className="text-text-muted">{SALON_CONFIG.hoursSummary}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <a href={SALON_CONFIG.phone.href} className={cn(buttonVariants({ variant: "primary", size: "md" }))}>
              Call {SALON_CONFIG.phone.display}
            </a>
            <Link href="/book" className={cn(buttonVariants({ variant: "secondary", size: "md" }))}>
              Book online
            </Link>
          </div>
        </Card>

        <Card tone="soft" className="relative min-h-[280px] overflow-hidden p-0">
          <iframe
            title="MK Salon & Spa Pickerington Location Map"
            src="https://www.openstreetmap.org/export/embed.html?bbox=-82.7465897%2C39.899118%2C-82.7265897%2C39.913118&layer=mapnik&marker=39.906118%2C-82.7365897"
            className="h-full min-h-[280px] w-full border-0 block"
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
        </Card>
      </div>
    </div>
  );
}
