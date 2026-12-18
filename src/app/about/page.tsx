import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SALON_CONFIG } from "@/lib/config/salon";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "About Us",
  description: `Meet Mikky Kaur, Owner of ${SALON_CONFIG.name} in Pickerington, OH.`,
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
      <header className="grid items-center gap-10 md:grid-cols-12">
        <div className="flex justify-center md:col-span-5">
          <div className="relative h-64 w-64 overflow-hidden rounded-full border-4 border-surface-soft shadow-[var(--shadow-soft)] sm:h-80 sm:w-80">
            <Image
              src="/brand/founder.png"
              alt="Mikky Kaur, Owner of MK Salon & Spa"
              fill
              priority
              sizes="(max-width: 768px) 256px, 320px"
              className="object-cover"
            />
          </div>
        </div>

        <div className="space-y-5 text-center md:col-span-7 md:text-left">
          <Badge variant="blush">The Owner of MK Salon &amp; Spa</Badge>
          <h1 className="font-display text-5xl font-medium text-text sm:text-6xl">
            Mikky Kaur
          </h1>
          <p className="text-base leading-relaxed text-text-muted sm:text-lg">
            Welcome to MK Salon &amp; Spa, where beauty meets relaxation. Led by the talented Mikky Kaur, we offer a full range of services, from expert threading and waxing to luxurious hair styling and rejuvenating facials. Every visit is a retreat designed to leave you refreshed, confident, and radiant. Treat yourself to elegance and pampering at MK Salon &amp; Spa — because you deserve the best!
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2 md:justify-start">
            <Link href="/book" className={cn(buttonVariants({ variant: "primary", size: "lg" }))}>
              Book an appointment
            </Link>
            <Link href="/memberships" className={cn(buttonVariants({ variant: "secondary", size: "lg" }))}>
              Memberships &amp; Packages
            </Link>
          </div>
        </div>
      </header>
    </div>
  );
}
