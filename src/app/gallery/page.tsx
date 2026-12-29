import type { Metadata } from "next";
import { GalleryGrid, type GalleryItem } from "@/components/gallery/gallery-grid";
import { prisma } from "@/lib/db/prisma";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Explore brow shaping, lash sets, and our calm treatment spaces at MK Salon & Spa.",
};

export const revalidate = 300;

const DEMO_GALLERY: GalleryItem[] = [
  {
    id: "gal-1",
    title: "Lash Lift Before & After",
    category: "Lashes",
    imageUrl: "/images/salon/lash-lift-before-after.jpg",
    altText: "Lash lift before and after transformation",
    caption: "Naturally lifted, curled lashes with long-lasting definition.",
    aspect: "wide",
  },
  {
    id: "gal-2",
    title: "Soft Classic Lash Extensions",
    category: "Lashes",
    imageUrl: "/images/salon/lash-extensions-classic.jpg",
    altText: "Classic lash extensions close-up at MK Salon & Spa",
    caption: "Weightless, natural-looking classic set tailored to your eye shape.",
    aspect: "square",
  },
  {
    id: "gal-3",
    title: "Facial Treatment Room",
    category: "Studio",
    imageUrl: "/images/salon/facial-treatment-room.jpg",
    altText: "MK Salon & Spa facial treatment room with LED dome",
    caption: "Private facial beds with warm lighting and LED light therapy.",
    aspect: "tall",
  },
  {
    id: "gal-4",
    title: "Hydra-Facial Treatment",
    category: "Facials",
    imageUrl: "/images/salon/hydrafacial-treatment.jpg",
    altText: "Hydra-Facial treatment at MK Salon & Spa",
    caption: "Deep cleansing, gentle exfoliation, and lasting hydration.",
    aspect: "square",
  },
  {
    id: "gal-5",
    title: "Permanent Makeup Artistry",
    category: "Brows",
    imageUrl: "/images/salon/pmu-1.jpg",
    altText: "Permanent makeup powder brows and lip blush",
    caption: "Soft ombré powder brows and natural lip blush tailored to your tone.",
    aspect: "square",
  },
  {
    id: "gal-6",
    title: "Japanese Head Spa & Massage",
    category: "Facials",
    imageUrl: "/images/salon/headspa-1.jpg",
    altText: "Luxury Japanese head spa treatment",
    caption: "Warm herbal mist, scalp therapy, and deep relaxation.",
    aspect: "wide",
  },
  {
    id: "gal-7",
    title: "BB Glow Facial",
    category: "Facials",
    imageUrl: "/images/salon/bb-glow-facial.jpg",
    altText: "BB Glow microneedling facial treatment",
    caption: "Micro-needling serum infusion for bright, even, radiant skin.",
    aspect: "square",
  },
  {
    id: "gal-8",
    title: "MK Salon & Spa Storefront",
    category: "Studio",
    imageUrl: "/images/salon/WhatsApp%20Image%202026-12-22%20at%2010.10.46%20AM.jpeg",
    altText: "MK Salon & Spa storefront at 7905 Refugee Rd, Pickerington",
    caption: "Visit us at 7905 Refugee Rd in Pickerington, Ohio.",
    aspect: "tall",
  },
  {
    id: "gal-9",
    title: "Threading & Styling Floor",
    category: "Studio",
    imageUrl: "/images/salon/WhatsApp%20Image%202026-12-22%20at%2010.10.47%20AM%20(2).jpeg",
    altText: "MK Salon & Spa interior styling and threading chairs",
    caption: "Clean, sunlit stations designed for comfort and precision.",
    aspect: "square",
  },
  {
    id: "gal-10",
    title: "Salon Stations & Mirrors",
    category: "Studio",
    imageUrl: "/images/salon/WhatsApp%20Image%202026-12-22%20at%2010.10.46%20AM%20(1).jpeg",
    altText: "MK Salon & Spa mirrors and treatment stations",
    caption: "Hygienic workspaces stocked for threading, waxing, and facials.",
    aspect: "square",
  },
  {
    id: "gal-11",
    title: "Warm Welcome Lounge",
    category: "Studio",
    imageUrl: "/images/salon/WhatsApp%20Image%202026-12-22%20at%2010.10.47%20AM%20(1).jpeg",
    altText: "MK Salon & Spa client seating and waiting area",
    caption: "Relaxing seating area for walk-ins and scheduled guests.",
    aspect: "tall",
  },
  {
    id: "gal-12",
    title: "Treatment Suite Overview",
    category: "Studio",
    imageUrl: "/images/salon/WhatsApp%20Image%202026-12-22%20at%2010.10.47%20AM.jpeg",
    altText: "MK Salon & Spa full interior view",
    caption: "Full view of our Pickerington beauty studio.",
    aspect: "wide",
  },
  {
    id: "gal-13",
    title: "Permanent Powder Brows (Before, After & Healed)",
    category: "Brows",
    imageUrl: "/images/salon/permanent%20eyebrows%20(powder).jpeg",
    altText: "Permanent powder eyebrows before, after, and healed results",
    caption: "Soft, natural-looking ombré powder brows shown before, immediately after, and healed.",
    aspect: "wide",
  },
  {
    id: "gal-14",
    title: "Eyebrow Lamination Before & After",
    category: "Brows",
    imageUrl: "/images/salon/Eyebrow%20lamination%20before%20and%20after.jpeg",
    altText: "Eyebrow lamination before and after transformation",
    caption: "Crisp, lifted, and defined brows after lamination and precision shaping.",
    aspect: "tall",
  },
  {
    id: "gal-15",
    title: "Laminated & Tinted Brows Close-Up",
    category: "Brows",
    imageUrl: "/images/salon/laminated-tinted-eyebrows-closeup.jpg",
    altText: "Close-up of laminated and tinted eyebrows",
    caption: "Fluffy, soft, naturally tinted laminated brows with clean definition.",
    aspect: "square",
  },
  {
    id: "gal-16",
    title: "Eyebrow Threading Before & After",
    category: "Brows",
    imageUrl: "/images/salon/Eyebrow%20threading%20before%20and%20after.jpeg",
    altText: "Eyebrow threading before and after shaping",
    caption: "Clean, symmetrical arches achieved with precision organic cotton threading.",
    aspect: "wide",
  },
];

async function getGalleryItems(): Promise<GalleryItem[]> {
  try {
    const url = process.env.DATABASE_URL;
    if (!url || url.includes("user:password@localhost")) return DEMO_GALLERY;
    const rows = await prisma.galleryImage.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
    });
    if (rows.length === 0) return DEMO_GALLERY;
    return rows.map((r, i) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      imageUrl: r.imageUrl,
      altText: r.altText,
      caption: r.caption,
      aspect: i % 3 === 0 ? "tall" : "square",
    }));
  } catch {
    return DEMO_GALLERY;
  }
}

export default async function GalleryPage() {
  const items = await getGalleryItems();

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:space-y-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
      <header className="max-w-2xl space-y-2">
        <h1 className="font-display text-3xl font-medium text-brand sm:text-5xl">
          Studio gallery
        </h1>
        <p className="text-sm text-text-muted sm:text-base">
          A look at our brow artistry, lash work, and quiet treatment suites.
        </p>
      </header>

      <GalleryGrid items={items} />
    </div>
  );
}
