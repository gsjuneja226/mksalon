import type { Metadata } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { SALON_CONFIG } from "@/lib/config/salon";
import { DEMO_STORE_STATUS } from "@/lib/data/demo-seed";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { MobileStickyBar } from "@/components/layout/mobile-sticky-bar";
import { ScrollToTop } from "@/components/layout/scroll-to-top";
import { StoreStatusBanner } from "@/components/brand/store-status-chip";
import { SalonJsonLd } from "@/components/seo/json-ld";
import { CookieConsentAndAnalytics } from "@/components/privacy/cookie-consent";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});

const jost = Jost({
  subsets: ["latin"],
  variable: "--font-jost",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
  ),
  title: {
    default: `${SALON_CONFIG.name} · Brows, Lashes & Facials`,
    template: `%s · ${SALON_CONFIG.name}`,
  },
  description: SALON_CONFIG.description,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

  const content = (
    <html lang="en" className={`${cormorant.variable} ${jost.variable}`}>
      <body className="min-h-screen flex flex-col bg-background text-foreground antialiased">
        <ScrollToTop />
        <SalonJsonLd />
        <StoreStatusBanner status={DEMO_STORE_STATUS} />
        <SiteHeader status={DEMO_STORE_STATUS} />
        <main className="flex-1">{children}</main>
        <SiteFooter status={DEMO_STORE_STATUS} />
        <MobileStickyBar />
        <CookieConsentAndAnalytics
          gaMeasurementId={process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}
        />
      </body>
    </html>
  );

  return hasClerk ? <ClerkProvider>{content}</ClerkProvider> : content;
}
