export interface SalonHoursEntry {
  day: string;
  dayOfWeek: number; // 0 = Sun, 1 = Mon, ... 6 = Sat
  openTime: string | null;
  closeTime: string | null;
  label: string;
}

export const SALON_CONFIG = {
  name: "MK Salon & Spa",
  tagline: "Beauty Salon in Pickerington, OH · Brows · Lashes · Facials · Waxing",
  description:
    "MK Salon & Spa is a 5-star rated beauty salon in Pickerington, Ohio, specializing in eyebrow threading, brow shaping, brow lamination, lash extensions, lash lift & tint, permanent makeup (powder brows), facials, waxing, and skin care treatments.",
  aboutLong:
    "Serving Pickerington, Reynoldsburg, Canal Winchester, and Columbus, our licensed beauty experts deliver clean, precise, and natural-looking results in a hygienic, welcoming environment.",
  address: {
    street: "7905",
    city: "Pickerington",
    state: "OH",
    zip: "43147",
    full: "7905 Pickerington, OH 43147",
    isDemo: false,
  },
  phone: {
    display: "(614) 829-2255",
    href: "tel:+16148292255",
    isDemo: false,
  },
  email: {
    display: "mkthreadings@gmail.com",
    href: "mailto:mkthreadings@gmail.com",
    isDemo: false,
  },
  timezone: process.env.NEXT_PUBLIC_SALON_TIMEZONE || "America/New_York",
  googleMapsUrl:
    "https://www.google.com/maps/dir//%27%27/data=!4m8!4m7!1m0!1m5!1m1!1s0x88387b007c430e0b:0xbc1b9caf8676dac7!2m2!1d-82.7365897!2d39.906118",
  social: {
    instagram: "https://www.instagram.com/mksalonandspa",
    facebook: "https://www.facebook.com/mksalonandspapickerington",
    yelp: "https://www.yelp.com/biz/mk-threading-and-waxing-pickerington",
  },
  hoursSummary: "Mon 10am–3pm · Tue–Sat 10am–6pm · Sun Closed",
  weeklyHours: [
    { day: "Monday", dayOfWeek: 1, openTime: "10:00", closeTime: "15:00", label: "10:00 AM – 3:00 PM" },
    { day: "Tuesday", dayOfWeek: 2, openTime: "10:00", closeTime: "18:00", label: "10:00 AM – 6:00 PM" },
    { day: "Wednesday", dayOfWeek: 3, openTime: "10:00", closeTime: "18:00", label: "10:00 AM – 6:00 PM" },
    { day: "Thursday", dayOfWeek: 4, openTime: "10:00", closeTime: "18:00", label: "10:00 AM – 6:00 PM" },
    { day: "Friday", dayOfWeek: 5, openTime: "10:00", closeTime: "18:00", label: "10:00 AM – 6:00 PM" },
    { day: "Saturday", dayOfWeek: 6, openTime: "10:00", closeTime: "18:00", label: "10:00 AM – 6:00 PM" },
    { day: "Sunday", dayOfWeek: 0, openTime: null, closeTime: null, label: "Closed" },
  ] satisfies SalonHoursEntry[],
  amenities: [
    "Wheelchair accessible parking lot & restroom",
    "Free Wi-Fi & Restroom",
    "LGBTQ+ friendly · Transgender safespace",
  ],
  inSalonPayments: "Cash, Credit & Debit Cards (Visa, MasterCard, Amex, JCB), Checks",
  policies: {
    paymentNote:
      "All services are paid in person at the salon (Cash, Cards, Checks accepted). No online prepayment required.",
    cancellationHours: 24,
    lateArrivalGraceMinutes: 10,
    minNoticeHours: 2,
    maxReschedules: 2,
    maxNoShowStrikes: 3,
  },
} as const;
