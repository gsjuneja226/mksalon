import { SALON_CONFIG } from "@/lib/config/salon";
import { DEMO_SERVICES } from "@/lib/data/demo-seed";

export function SalonJsonLd() {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BeautySalon",
    name: SALON_CONFIG.name,
    description: SALON_CONFIG.description,
    url: baseUrl,
    telephone: SALON_CONFIG.phone.display,
    email: SALON_CONFIG.email.display,
    address: {
      "@type": "PostalAddress",
      streetAddress: SALON_CONFIG.address.street,
      addressLocality: SALON_CONFIG.address.city,
      addressRegion: SALON_CONFIG.address.state,
      postalCode: SALON_CONFIG.address.zip,
      addressCountry: "US",
    },
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Brows, Lashes & Facials",
      itemListElement: DEMO_SERVICES.slice(0, 6).map((s) => ({
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: s.name,
          description: s.shortDescription,
        },
        price: (s.priceCents / 100).toFixed(2),
        priceCurrency: "USD",
      })),
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
