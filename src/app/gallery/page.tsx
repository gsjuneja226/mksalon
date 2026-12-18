import type { Metadata } from "next";
import { GalleryGrid, type GalleryItem } from "@/components/gallery/gallery-grid";
import { prisma } from "@/lib/db/prisma";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Explore brow shaping, lash sets, and our calm treatment spaces at MK Salon & Spa.",
};

export const dynamic = "force-dynamic";

const DEMO_GALLERY: GalleryItem[] = [
  {
    id: "gal-1",
    title: "Feathered Brow Lamination",
    category: "Brows",
    imageUrl: "/images/salon/brows-1.jpg",
    altText: "Feathered brow lamination and threading",
    caption: "Softly lifted arches with organic cotton threading and keratin finish.",
    aspect: "tall",
  },
  {
    id: "gal-2",
    title: "Weightless Classic Lashes",
    category: "Lashes",
    imageUrl: "/images/salon/lashes-1.jpg",
    altText: "Classic lash extensions application",
    caption: "One-to-one ultra-fine extensions for effortless daily definition.",
    aspect: "square",
  },
  {
    id: "gal-3",
    title: "Treatment Room Calm",
    category: "Studio",
    imageUrl: "/images/salon/studio-1.jpg",
    altText: "MK Salon & Spa treatment room",
    caption: "Warm linens, quiet lighting, and single-guest private suites.",
    aspect: "wide",
  },
  {
    id: "gal-4",
    title: "Signature Calm Facial",
    category: "Facials",
    imageUrl: "/images/salon/facial-1.jpg",
    altText: "Signature calm facial",
    caption: "Lymphatic sculpting massage and barrier-kind hydro-jelly care.",
    aspect: "tall",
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
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <header className="max-w-2xl space-y-3">
        <h1 className="font-display text-5xl font-medium text-brand sm:text-6xl">
          Studio gallery
        </h1>
        <p className="text-base text-text-muted">
          A look at our brow artistry, lash work, and quiet treatment suites. Studio photos can be uploaded anytime from the admin gallery manager.
        </p>
      </header>

      <GalleryGrid items={items} />
    </div>
  );
}
