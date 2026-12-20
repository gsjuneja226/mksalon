export type ServiceCategorySlug =
  | "threading"
  | "facials"
  | "lashes"
  | "waxing"
  | "addons"
  | "permanent-makeup"
  | "makeup-henna"
  | "massages"
  | "hair";

export interface DemoService {
  id: string;
  slug: string;
  categorySlug: ServiceCategorySlug;
  categoryName: string;
  name: string;
  shortDescription: string;
  description: string;
  durationMinutes: number;
  bufferMinutes: number;
  priceCents: number;
  isDemoPrice: boolean;
  featured: boolean;
  maxConcurrent: number;
  whatToExpect: string[];
}

export interface DemoStaff {
  id: string;
  name: string;
  roleTitle: string;
  bio: string;
  specialties: string[];
  accentTint: string;
}

export interface DemoReview {
  id: string;
  authorName: string;
  serviceLabel: string;
  rating: number;
  quote: string;
  isSample: boolean;
  dateLabel?: string;
}

export interface DemoFaq {
  id: string;
  category: "Appointments" | "Brows & Lashes" | "Facials" | "Policies";
  question: string;
  answer: string;
}

export interface MembershipPlan {
  id: string;
  name: string;
  priceLabel: string;
  cadence: string;
  savingNote: string | null;
  validityNote: string | null;
  includedServices: string[];
}

export type StoreStatusMode =
  | "OPEN"
  | "BUSY"
  | "FULL"
  | "BOOKING_PAUSED"
  | "CLOSED_NOW"
  | "CLOSED_TODAY"
  | "CLOSED_RANGE";

export interface PublicStoreStatus {
  mode: StoreStatusMode;
  headline: string;
  detail: string | null;
  waitMinutes: number | null;
  occupiedSlots?: number;
  totalSlots?: number;
  reopensAtLabel: string | null;
  bookingEnabledToday: boolean;
  bookingEnabledFuture: boolean;
}

export const DEMO_STORE_STATUS: PublicStoreStatus = {
  mode: "OPEN",
  headline: "Open now",
  detail: "Walk-ins welcome · Facials & Makeup by appointment",
  waitMinutes: null,
  occupiedSlots: 0,
  totalSlots: 4,
  reopensAtLabel: null,
  bookingEnabledToday: true,
  bookingEnabledFuture: true,
};

export const DEMO_CATEGORIES: {
  slug: ServiceCategorySlug;
  name: string;
  summary: string;
}[] = [
  {
    slug: "threading",
    name: "Threading",
    summary: "Expert organic cotton threading, brow tinting, lamination, henna brows, and hairstyling.",
  },
  {
    slug: "facials",
    name: "Facials",
    summary: "Customized facials, enzyme peels, Hydra-Facial, and micro-needling for radiant skin.",
  },
  {
    slug: "lashes",
    name: "Lashes",
    summary: "Cluster eyelash extensions, lash lift + tint, refills, and strip lashes.",
  },
  {
    slug: "waxing",
    name: "Waxing",
    summary: "Gentle, thorough waxing services for face and body.",
  },
  {
    slug: "addons",
    name: "Add-Ons",
    summary: "Targeted enhancements including dermaplane, microdermabrasion, and hydro-jelly masks.",
  },
  {
    slug: "permanent-makeup",
    name: "Permanent Makeup",
    summary: "Microblading, permanent eyeliner, lip blush, and touchup sessions.",
  },
  {
    slug: "makeup-henna",
    name: "Makeup & Henna",
    summary: "Classic, party/event, and bridal makeup plus custom henna artistry.",
  },
  {
    slug: "massages",
    name: "Massages & Head Spa",
    summary: "Relaxing oil massages and authentic Japanese Head Spa rituals.",
  },
  {
    slug: "hair",
    name: "Haircuts",
    summary: "Women's, men's, skin fades, and kids' haircuts.",
  },
];

function makeService(
  id: string,
  slug: string,
  categorySlug: ServiceCategorySlug,
  categoryName: string,
  name: string,
  durationMinutes: number,
  priceDollars: number,
  shortDescription: string,
  featured = false
): DemoService {
  return {
    id,
    slug,
    categorySlug,
    categoryName,
    name,
    shortDescription,
    description: `${shortDescription} Performed with hygienic care at MK Salon & Spa in Pickerington, OH.`,
    durationMinutes,
    bufferMinutes: durationMinutes >= 45 ? 10 : 5,
    priceCents: priceDollars * 100,
    isDemoPrice: false,
    featured,
    maxConcurrent: 2,
    whatToExpect: ["Personalized consultation included", "Paid in person at the salon"],
  };
}

export const DEMO_SERVICES: DemoService[] = [
  // THREADING
  makeService("srv-eyebrow-threading", "eyebrow-threading", "threading", "Threading", "Eyebrow Threading", 10, 11, "Precision organic cotton threading for clean, balanced brows.", true),
  makeService("srv-brow-lamination-tint", "eyebrow-lamination-tint", "threading", "Threading", "Eyebrow Lamination + Tint", 60, 77, "Lifted, feathered brow lamination paired with custom tint.", true),
  makeService("srv-eyebrow-tint", "eyebrow-tint", "threading", "Threading", "Eyebrow Tint", 15, 17, "Custom-matched semi-permanent brow tint.", true),
  makeService("srv-upper-lip-threading", "upper-lip-threading", "threading", "Threading", "Upper Lip Threading", 5, 7, "Quick, gentle upper lip hair removal."),
  makeService("srv-henna-eyebrow", "henna-eyebrow", "threading", "Threading", "Henna Eyebrow", 20, 22, "Natural henna tint for fuller-looking brows and soft skin stain."),
  makeService("srv-full-face-threading", "full-face-threading", "threading", "Threading", "Full Face Threading", 30, 39, "Complete facial threading for smooth skin."),
  makeService("srv-side-burn-threading", "side-burn-threading", "threading", "Threading", "Side Burn Threading", 15, 11, "Clean sideburn shaping via threading."),
  makeService("srv-chin-threading", "chin-threading", "threading", "Threading", "Chin Threading", 10, 10, "Gentle chin hair removal."),
  makeService("srv-forehead-threading", "forehead-threading", "threading", "Threading", "Forehead Threading", 5, 6, "Smooth forehead threading."),
  makeService("srv-neck-threading", "neck-threading", "threading", "Threading", "Neck Threading", 60, 10, "Thorough neck threading."),
  makeService("srv-womens-hairstyling", "womens-hairstyling", "threading", "Threading", "Women's Hairstyling", 30, 34, "Polished styling for everyday or special occasions."),

  // FACIALS
  makeService("srv-basic-facial", "basic-facial", "facials", "Facials", "Basic Facial", 25, 50, "Refreshing cleanse, exfoliation, and hydration.", true),
  makeService("srv-acne-facial", "acne-facial", "facials", "Facials", "Acne Facial", 45, 56, "Targeted clarifying facial to calm breakouts.", true),
  makeService("srv-enzyme-peel", "enzyme-peel", "facials", "Facials", "Enzyme Peel", 30, 39, "Gentle fruit-enzyme resurfacing for brighter skin."),
  makeService("srv-hydra-facial", "hydra-facial", "facials", "Facials", "Hydra-Facial", 60, 111, "Deep hydro-exfoliation and intense moisture infusion.", true),
  makeService("srv-anti-ageing-facial", "anti-ageing-facial", "facials", "Facials", "Anti-Ageing Facial", 45, 67, "Firming, peptide-rich rejuvenating facial."),
  makeService("srv-microneedling-facial", "micro-needling-facial", "facials", "Facials", "Micro-Needling Facial", 60, 133, "Collagen-stimulating skin renewal treatment."),

  // LASHES
  makeService("srv-cluster-lashes", "cluster-eyelash-extensions", "lashes", "Lashes", "Cluster Eyelash Extensions", 30, 34, "Fuller, fluttery cluster lash extensions.", true),
  makeService("srv-eyelash-tint", "eyelash-tint", "lashes", "Lashes", "Eyelash Tint", 20, 17, "Rich black-brown tint for effortless natural definition."),
  makeService("srv-lash-refill", "lash-refill", "lashes", "Lashes", "Lash Refill", 60, 56, "Maintains and refreshes your lash extension retention."),
  makeService("srv-strip-lashes", "strip-lashes", "lashes", "Lashes", "Strip Lashes", 10, 11, "Custom-fitted strip lash application."),
  makeService("srv-lash-lift-tint", "lash-lift-tint", "lashes", "Lashes", "Lash Lift + Tint", 60, 72, "Root lift and dark tint lasting 6 to 8 weeks.", true),

  // WAXING
  makeService("srv-arm-waxing", "arm-waxing", "waxing", "Waxing", "Arm Waxing", 30, 39, "Smooth full arm waxing."),
  makeService("srv-brazilian-waxing", "brazilian-waxing", "waxing", "Waxing", "Brazilian Waxing", 30, 56, "Thorough, gentle Brazilian wax.", true),
  makeService("srv-under-arm-waxing", "under-arm-waxing", "waxing", "Waxing", "Under Arm Waxing", 15, 14, "Quick underarm waxing."),
  makeService("srv-ear-nostril-waxing", "ear-nostril-waxing", "waxing", "Waxing", "Ear/Nostril Waxing", 10, 9, "Clean ear and nostril waxing."),
  makeService("srv-bikini-waxing", "bikini-waxing", "waxing", "Waxing", "Bikini Waxing", 30, 39, "Clean bikini-line waxing."),
  makeService("srv-chest-strip", "chest-strip", "waxing", "Waxing", "Chest Strip", 10, 9, "Targeted chest strip waxing."),
  makeService("srv-full-butt-waxing", "full-butt-waxing", "waxing", "Waxing", "Full Butt Waxing", 20, 22, "Gentle full butt waxing."),
  makeService("srv-nape-waxing", "nape-waxing", "waxing", "Waxing", "Nape Waxing", 10, 11, "Clean hairline nape waxing."),
  makeService("srv-leg-waxing", "leg-waxing", "waxing", "Waxing", "Leg Waxing", 45, 50, "Silky smooth leg waxing."),
  makeService("srv-full-body-waxing", "full-body-waxing", "waxing", "Waxing", "Full Body Waxing", 90, 221, "Complete head-to-toe waxing session."),
  makeService("srv-full-back-waxing", "full-back-waxing", "waxing", "Waxing", "Full Back Waxing", 20, 39, "Smooth full back waxing."),
  makeService("srv-lower-back-waxing", "lower-back-waxing", "waxing", "Waxing", "Lower Back Waxing", 15, 17, "Targeted lower back waxing."),
  makeService("srv-full-stomach-waxing", "full-stomach-waxing", "waxing", "Waxing", "Full Stomach Waxing", 20, 17, "Smooth full stomach waxing."),
  makeService("srv-eyebrow-waxing", "eyebrow-waxing", "waxing", "Waxing", "Eyebrow Waxing", 15, 11, "Crisp brow shaping with gentle wax."),

  // ADD-ONS
  makeService("srv-addon-microderm", "microdermabrasion-addon", "addons", "Add-Ons", "Microdermabrasion", 30, 22, "Diamond-tip exfoliation add-on."),
  makeService("srv-addon-dermaplane", "dermaplane-addon", "addons", "Add-Ons", "Dermaplane", 20, 34, "Removes dead skin and peach fuzz for smooth radiance.", true),
  makeService("srv-addon-microcurrent", "microcurrent-addon", "addons", "Add-Ons", "Microcurrent", 15, 17, "Toning microcurrent lift add-on."),
  makeService("srv-addon-peel", "lunch-time-chemical-peel", "addons", "Add-Ons", "Lunch Time Chemical Peel", 15, 28, "Zero-downtime brightening peel."),
  makeService("srv-addon-hydrojelly", "hydro-jelly-mask", "addons", "Add-Ons", "Hydro-Jelly Mask", 15, 17, "Cooling, deeply hydrating hydro-jelly mask."),

  // PERMANENT MAKEUP
  makeService("srv-pmu-microblading", "microblading-eyebrows", "permanent-makeup", "Permanent Makeup", "Microblading (Eyebrows)", 180, 330, "Natural hair-stroke semi-permanent brow artistry.", true),
  makeService("srv-pmu-brow-touchup", "eyebrow-touchup", "permanent-makeup", "Permanent Makeup", "Eyebrow Touchup", 120, 165, "Color and shape perfection touchup."),
  makeService("srv-pmu-eyeliner", "permanent-eyeliner", "permanent-makeup", "Permanent Makeup", "Permanent Eyeliner", 180, 276, "Long-lasting lash-line definition."),
  makeService("srv-pmu-eyeliner-touchup", "eyeliner-touchup", "permanent-makeup", "Permanent Makeup", "Eyeliner Touchup", 120, 165, "Permanent eyeliner refresh."),
  makeService("srv-pmu-lip-blush", "lip-blush", "permanent-makeup", "Permanent Makeup", "Lip Blush", 120, 276, "Soft, natural tinted lip enhancement."),
  makeService("srv-pmu-lip-touchup", "lip-blush-touchup", "permanent-makeup", "Permanent Makeup", "Lip Blush Touchup", 60, 111, "Lip blush color boost."),

  // MAKEUP & HENNA
  makeService("srv-classic-makeup", "classic-makeup", "makeup-henna", "Makeup & Henna", "Classic Makeup", 60, 72, "Timeless, polished everyday or portrait makeup."),
  makeService("srv-party-makeup", "party-event-makeup", "makeup-henna", "Makeup & Henna", "Party/Event Makeup", 75, 83, "Glamorous long-wear event makeup."),
  makeService("srv-henna", "henna", "makeup-henna", "Makeup & Henna", "Henna", 20, 17, "Intricate natural henna body art."),
  makeService("srv-bridal-makeup", "bridal-makeup", "makeup-henna", "Makeup & Henna", "Bridal Makeup", 60, 165, "Bespoke bridal makeup for your special day.", true),

  // MASSAGES & HEAD SPA
  makeService("srv-hair-oil-massage", "hair-oil-massage", "massages", "Massages & Head Spa", "Hair Oil Massage", 20, 22, "Nourishing warm oil scalp massage."),
  makeService("srv-back-neck-massage", "back-neck-massage", "massages", "Massages & Head Spa", "Back & Neck Massage", 20, 39, "Tension-relieving back and neck massage."),
  makeService("srv-japanese-head-massage", "japanese-head-massage", "massages", "Massages & Head Spa", "Japanese Head Massage", 60, 94, "Deeply calming Japanese scalp and head ritual.", true),
  makeService("srv-express-head-massage", "express-head-massage", "massages", "Massages & Head Spa", "Express Head Massage", 30, 56, "Focused 30-minute head and scalp relaxation."),
  makeService("srv-deluxe-japanese-head-spa", "deluxe-japanese-head-spa", "massages", "Massages & Head Spa", "Deluxe Japanese Head Spa", 75, 133, "Full luxury Japanese Head Spa experience.", true),

  // HAIRCUTS
  makeService("srv-mens-haircut", "regular-haircut-men", "hair", "Haircuts", "Regular Haircut (Men)", 35, 22, "Clean classic men's haircut."),
  makeService("srv-skin-fades", "skin-fades", "hair", "Haircuts", "Skin Fades", 45, 28, "Sharp, blended skin fade."),
  makeService("srv-kids-haircut", "kids-haircut", "hair", "Haircuts", "Kid's Haircut", 30, 17, "Patient, friendly haircut for kids."),
  makeService("srv-womens-haircut", "womens-haircut", "hair", "Haircuts", "Women's Haircut", 30, 34, "Tailored women's cut and shape."),
];

export const MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    id: "plan-lash-combo",
    name: "Lash Combo",
    priceLabel: "$65",
    cadence: "Every month · Unlimited sessions per month",
    savingNote: null,
    validityNote: null,
    includedServices: ["Cluster Eyelash Extensions", "Eyebrow Tint"],
  },
  {
    id: "plan-threading-combo",
    name: "Threading Combo",
    priceLabel: "$45",
    cadence: "Every month · Unlimited sessions per month",
    savingNote: null,
    validityNote: null,
    includedServices: ["Eyebrow Threading", "Upper Lip Threading"],
  },
  {
    id: "plan-lash-lift-combo",
    name: "Lash Lift Combo",
    priceLabel: "$175",
    cadence: "5 sessions",
    savingNote: "Saving: $150",
    validityNote: "Valid for 12 months",
    includedServices: ["Lash Lift + Tint"],
  },
  {
    id: "plan-hydrafacial-combo",
    name: "Hydra-Facial Combo",
    priceLabel: "$500",
    cadence: "5 sessions",
    savingNote: "Saving: $150",
    validityNote: "Valid for 12 months",
    includedServices: ["Hydra-Facial", "Dermaplane"],
  },
];

export const DEMO_STAFF: DemoStaff[] = [
  {
    id: "staff-mikky",
    name: "Mikky Kaur",
    roleTitle: "Founder & Owner of MK Salon & Spa",
    bio: "Led by the talented Mikky Kaur, MK Salon & Spa offers a full range of services from expert threading and waxing to luxurious hair styling, permanent makeup, and rejuvenating facials.",
    specialties: ["Threading", "Permanent Makeup", "Hydra-Facial"],
    accentTint: "#F4DCDC",
  },
  {
    id: "staff-specialist-2",
    name: "MK Lash & Skin Specialist",
    roleTitle: "Licensed Esthetician & Lash Artist",
    bio: "Specializing in lash lifts, cluster eyelash extensions, Japanese Head Spa, and customized facials.",
    specialties: ["Lash Lift + Tint", "Japanese Head Spa", "Dermaplane"],
    accentTint: "#F5F4F0",
  },
];

export const DEMO_REVIEWS: DemoReview[] = [
  {
    id: "rev-1",
    authorName: "Aarya S",
    serviceLabel: "Eyebrow Threading & Tint",
    rating: 5,
    quote:
      "This place is amazing! I went here today to get my eyebrows threaded/tinted for the first time and I was extremely nervous. The staff is very friendly and did such an amazing job! The vibe here is also very welcoming and cozy.",
    isSample: false,
    dateLabel: "3 months ago",
  },
  {
    id: "rev-2",
    authorName: "Nicole Miller",
    serviceLabel: "Eyebrow Threading & Tint",
    rating: 5,
    quote:
      "My new spot! They are always professional, time efficient, & kind. The plants are pretty too! I got my eyebrows threaded & tinted. Never disappoints!",
    isSample: false,
    dateLabel: "6 months ago",
  },
  {
    id: "rev-3",
    authorName: "Kelly Nutter",
    serviceLabel: "Brow Shaping",
    rating: 5,
    quote:
      "She did a great job, very thorough. She took the time to make sure everything was even and spaced correctly. Reasonable prices. I would definitely go back.",
    isSample: false,
    dateLabel: "2 months ago",
  },
  {
    id: "rev-4",
    authorName: "Tashara Harris",
    serviceLabel: "Brows & Lashes",
    rating: 5,
    quote:
      "I had an amazing experience today with MK Salon & Spa. My technician did a wonderful job on my eyebrows and lashes service. She listened to exactly how I wanted my eyebrows and lashes.",
    isSample: false,
    dateLabel: "9 months ago",
  },
  {
    id: "rev-5",
    authorName: "Jessica Hanover",
    serviceLabel: "Threading & Custom Facial",
    rating: 5,
    quote:
      "Wonderful place. Amazing threading! I can have beautiful eyebrows for twice as long as waxing. My facial was also custom to my skin needs. Absolutely love this place.",
    isSample: false,
    dateLabel: "6 months ago",
  },
  {
    id: "rev-6",
    authorName: "Sephirah Damier",
    serviceLabel: "Powder Brows & Threading",
    rating: 5,
    quote:
      "Mikky (the owner) is so amazing at what she does. She always takes her time when I'm in her chair and is incredibly precise and detail-oriented. Her prices are so affordable!",
    isSample: false,
    dateLabel: "7 months ago",
  },
];

export const DEMO_FAQS: DemoFaq[] = [
  {
    id: "faq-1",
    category: "Appointments",
    question: "Do I need to pay online or leave a card to book?",
    answer:
      "No. We do not collect online payments, deposits, or credit card numbers on our website. All services and memberships are paid in person at the salon (Cash, Credit/Debit Cards, or Checks).",
  },
  {
    id: "faq-2",
    category: "Appointments",
    question: "Are walk-ins welcome?",
    answer:
      "Yes! Walk-ins are welcome for threading, waxing, and quick brow/lash services. Facials and makeup are by appointment.",
  },
  {
    id: "faq-3",
    category: "Policies",
    question: "What is your cancellation and rescheduling policy?",
    answer:
      "You can cancel or reschedule for free up to 24 hours before your appointment from your Account page or the link in your confirmation email.",
  },
  {
    id: "faq-4",
    category: "Policies",
    question: "Is the Pickerington salon wheelchair accessible?",
    answer:
      "Yes. We offer a wheelchair-accessible parking lot and restroom, free Wi-Fi, and an inclusive, welcoming space for all guests.",
  },
];
