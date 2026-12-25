import { HeroSlider } from "@/components/home/hero-slider";
import { Reveal } from "@/components/motion/reveal";
import { HomeServicesGrid } from "@/components/home/home-services-grid";
import { OurWorksCollage } from "@/components/home/our-works-collage";
import {
  HomeGallerySection,
  type HomeGalleryTile,
} from "@/components/home/home-gallery-section";
import { HomeReviewsSection } from "@/components/home/home-reviews-section";
import { VisitAndBookSection } from "@/components/home/visit-and-book-section";
import { SalonChatbot } from "@/components/chat/salon-chatbot";
import {
  getPublicReviews,
  getPublicServices,
} from "@/lib/db/public-data";

export const revalidate = 300;

const HOME_GALLERY_FALLBACK: HomeGalleryTile[] = [
  {
    id: "hg-1",
    title: "Permanent Powder Brows",
    category: "Brows",
    imageUrl: "/images/salon/permanent%20eyebrows%20(powder).jpeg",
    altText: "Permanent powder eyebrows before, after, and healed results",
    caption: "Soft, natural-looking ombré powder brows before, after, and healed.",
  },
  {
    id: "hg-2",
    title: "Eyebrow Lamination Before & After",
    category: "Brows",
    imageUrl: "/images/salon/Eyebrow%20lamination%20before%20and%20after.jpeg",
    altText: "Eyebrow lamination before and after transformation",
    caption: "Crisp, lifted, and defined brows after lamination and shaping.",
  },
  {
    id: "hg-3",
    title: "Eyebrow Threading Before & After",
    category: "Brows",
    imageUrl: "/images/salon/Eyebrow%20threading%20before%20and%20after.jpeg",
    altText: "Eyebrow threading before and after shaping",
    caption: "Clean, symmetrical arches achieved with precision cotton threading.",
  },
  {
    id: "hg-4",
    title: "Laminated & Tinted Brows",
    category: "Brows",
    imageUrl: "/images/salon/laminated-tinted-eyebrows-closeup.jpg",
    altText: "Close-up of laminated and tinted eyebrows",
    caption: "Fluffy, naturally tinted laminated brows with clean definition.",
  },
  {
    id: "hg-5",
    title: "Signature Calm Facial",
    category: "Facials",
    imageUrl: "/images/salon/facial-1.jpg",
    altText: "Signature calm botanical facial",
    caption: "Lymphatic sculpting massage and barrier-kind botanical mask.",
  },
  {
    id: "hg-6",
    title: "Japanese Head Spa",
    category: "Massages",
    imageUrl: "/images/salon/headspa-1.jpg",
    altText: "Luxury Japanese head spa and scalp massage",
    caption: "Restorative scalp mist, waterfall rinse, and neck & shoulder massage.",
  },
  {
    id: "hg-7",
    title: "MK Salon & Spa Storefront",
    category: "Studio",
    imageUrl: "/images/salon/WhatsApp%20Image%202026-12-22%20at%2010.10.46%20AM.jpeg",
    altText: "MK Salon & Spa storefront at 7905 Refugee Rd, Pickerington",
    caption: "Visit us at 7905 Refugee Rd in Pickerington, Ohio.",
  },
  {
    id: "hg-8",
    title: "Threading & Styling Floor",
    category: "Studio",
    imageUrl: "/images/salon/WhatsApp%20Image%202026-12-22%20at%2010.10.47%20AM%20(2).jpeg",
    altText: "MK Salon & Spa interior styling and threading floor",
    caption: "Clean, sunlit stations designed for comfort and precision.",
  },
];

export default async function HomePage() {
  const [services, reviews] = await Promise.all([
    getPublicServices(),
    getPublicReviews(),
  ]);

  return (
    <div className="bg-background">
      {/* 1. Slide-based Photo Hero (straight edges, clean minimal text) */}
      <HeroSlider />

      {/* 2. Book a service (4x2 mobile & desktop grid) */}
      <section
        id="our-services"
        className="mx-auto max-w-6xl px-4 py-4 sm:px-6 lg:px-8 lg:py-8"
      >
        <HomeServicesGrid services={services} />
      </section>

      {/* 3. Our Works (2x2 photo collage) */}
      <Reveal>
        <OurWorksCollage />
      </Reveal>

      {/* 4. Our Gallery (4x2 photo grid) */}
      <Reveal>
        <HomeGallerySection items={HOME_GALLERY_FALLBACK} />
      </Reveal>

      {/* 5. Reviews (horizontal swipe on mobile, 3x2 grid on desktop) */}
      <Reveal>
        <HomeReviewsSection reviews={reviews} />
      </Reveal>

      {/* 6. Visit Us & Map */}
      <VisitAndBookSection />

      {/* 7. Google AI Studio Chatbot */}
      <SalonChatbot />
    </div>
  );
}
