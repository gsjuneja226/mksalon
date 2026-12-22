import Link from "next/link";
import { Phone, Mail, Clock, MapPin } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { SALON_CONFIG } from "@/lib/config/salon";
import type { PublicStoreStatus } from "@/lib/data/demo-seed";

export function SiteFooter({ status }: { status: PublicStoreStatus }) {
  return (
    <footer className="border-t border-border bg-[#F5F4F0] text-text pb-24 md:pb-10">
      <div className="mx-auto max-w-6xl px-4 pt-8 pb-6 sm:px-6 sm:pt-14 sm:pb-10 lg:px-8">
        <div className="grid gap-6 sm:gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Left column: Logo, Get in touch, circular social buttons */}
          <div className="space-y-5 lg:col-span-4">
            <Logo href="/" />

            <div className="space-y-3 pt-1">
              <h2 className="text-sm font-semibold text-text">Get in touch</h2>
              <ul className="space-y-2.5 text-sm text-text-muted">
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-text" aria-hidden="true" />
                  <a
                    href={SALON_CONFIG.googleMapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-text transition-colors"
                  >
                    {SALON_CONFIG.address.full}
                  </a>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-text" aria-hidden="true" />
                  <a href={SALON_CONFIG.phone.href} className="hover:text-text transition-colors">
                    {SALON_CONFIG.phone.display}
                  </a>
                </li>
                <li className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 shrink-0 text-text" aria-hidden="true" />
                  <span>{SALON_CONFIG.hoursSummary}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-text" aria-hidden="true" />
                  <a href={SALON_CONFIG.email.href} className="hover:text-text transition-colors">
                    {SALON_CONFIG.email.display}
                  </a>
                </li>
              </ul>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <a
                href={SALON_CONFIG.social.instagram}
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-text transition-colors hover:border-text"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </a>
              <a
                href={SALON_CONFIG.social.facebook}
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-text transition-colors hover:border-text"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
              </a>
              <a
                href={SALON_CONFIG.social.yelp}
                target="_blank"
                rel="noreferrer"
                aria-label="Yelp"
                className="flex h-10 px-3.5 items-center justify-center rounded-full border border-border bg-white text-xs font-semibold text-text transition-colors hover:border-text"
              >
                Yelp
              </a>
            </div>
          </div>

          {/* Right columns: Services, Explore, Policies */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8">
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-text">Services</h2>
              <ul className="space-y-2 text-sm text-text-muted">
                <li>
                  <Link href="/services#threading" className="hover:text-text transition-colors">
                    Threading
                  </Link>
                </li>
                <li>
                  <Link href="/services#facials" className="hover:text-text transition-colors">
                    Facials
                  </Link>
                </li>
                <li>
                  <Link href="/services#lashes" className="hover:text-text transition-colors">
                    Lashes
                  </Link>
                </li>
                <li>
                  <Link href="/services#waxing" className="hover:text-text transition-colors">
                    Waxing
                  </Link>
                </li>
                <li>
                  <Link href="/services#permanent-makeup" className="hover:text-text transition-colors">
                    Permanent Makeup
                  </Link>
                </li>
                <li>
                  <Link href="/services#massages" className="hover:text-text transition-colors">
                    Massages &amp; Head Spa
                  </Link>
                </li>
                <li>
                  <Link href="/services" className="hover:text-text transition-colors">
                    All services
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-text">Explore</h2>
              <ul className="space-y-2 text-sm text-text-muted">
                <li>
                  <Link href="/book" className="hover:text-text transition-colors">
                    Book an appointment
                  </Link>
                </li>
                <li>
                  <Link href="/memberships" className="hover:text-text transition-colors">
                    Memberships &amp; Packages
                  </Link>
                </li>
                <li>
                  <Link href="/gallery" className="hover:text-text transition-colors">
                    Our Gallery
                  </Link>
                </li>
                <li>
                  <Link href="/reviews" className="hover:text-text transition-colors">
                    Reviews
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-text transition-colors">
                    About us
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-text transition-colors">
                    Contact us
                  </Link>
                </li>
                <li>
                  <Link href="/account" className="hover:text-text transition-colors">
                    My account
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-text">Policies</h2>
              <ul className="space-y-2 text-sm text-text-muted">
                <li>
                  <Link href="/privacy" className="hover:text-text transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-text transition-colors">
                    Terms of Use
                  </Link>
                </li>
                <li>
                  <Link href="/cancellation-policy" className="hover:text-text transition-colors">
                    Cancellation Policy
                  </Link>
                </li>
                <li>
                  <Link href="/faq" className="hover:text-text transition-colors">
                    FAQ
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-7 flex flex-col items-start justify-between gap-3 border-t border-border pt-6 text-xs text-text-muted sm:mt-12 sm:flex-row sm:items-center">
          <div>
            <p className="font-medium text-text">{SALON_CONFIG.name}</p>
            <p>
              {SALON_CONFIG.address.full} · Status: {status.headline}
            </p>
          </div>
          <p>&copy; {new Date().getFullYear()} {SALON_CONFIG.name}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
