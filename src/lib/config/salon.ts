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
    street: "7905 Refugee Rd",
    city: "Pickerington",
    state: "OH",
    zip: "43147",
    country: "United States",
    full: "7905 Refugee Rd, Pickerington, OH 43147",
    isDemo: false,
  },
  phone: {
    display: "+1 (909) 641-8116",
    href: "tel:+19096418116",
    isDemo: false,
  },
  email: {
    display: "mkthreadings@gmail.com",
    href: "mailto:mkthreadings@gmail.com",
    isDemo: false,
  },
  timezone: process.env.NEXT_PUBLIC_SALON_TIMEZONE || "America/New_York",
  googleMapsUrl:
    "https://www.google.com/maps/dir/?api=1&destination=7905+Refugee+Rd,+Pickerington,+OH+43147",
  googlePlaceUrl:
    "https://www.google.com/maps/search/?api=1&query=MK+Salon+%26+Spa,+7905+Refugee+Rd,+Pickerington,+OH+43147",
  googleReviewsUrl:
    "https://www.google.com/maps/search/?api=1&query=MK+Salon+%26+Spa+Pickerington+OH+reviews",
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

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12}${suffix}` : `${h12}:${String(m).padStart(2, "0")}${suffix}`;
}

export function getCurrentScheduleStatus(now: Date = new Date()): {
  isOpen: boolean;
  headline: string;
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SALON_CONFIG.timezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const weekdayStr = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hourStr = parts.find((p) => p.type === "hour")?.value ?? "10";
  const minuteStr = parts.find((p) => p.type === "minute")?.value ?? "00";
  const dayOfWeek = WEEKDAY_MAP[weekdayStr] ?? 1;
  const currentHHMM = `${hourStr === "24" ? "00" : hourStr}:${minuteStr}`;

  const todayEntry = SALON_CONFIG.weeklyHours.find((h) => h.dayOfWeek === dayOfWeek);
  if (
    todayEntry?.openTime &&
    todayEntry?.closeTime &&
    currentHHMM >= todayEntry.openTime &&
    currentHHMM < todayEntry.closeTime
  ) {
    return {
      isOpen: true,
      headline: `Open now · Closes ${formatTime12h(todayEntry.closeTime)}`,
    };
  }

  // Before opening today?
  if (todayEntry?.openTime && currentHHMM < todayEntry.openTime) {
    return {
      isOpen: false,
      headline: `Closed · Opens ${formatTime12h(todayEntry.openTime)}`,
    };
  }

  // Find next open day
  for (let offset = 1; offset <= 7; offset++) {
    const nextDay = (dayOfWeek + offset) % 7;
    const entry = SALON_CONFIG.weeklyHours.find((h) => h.dayOfWeek === nextDay);
    if (entry?.openTime) {
      const shortDay = entry.day.slice(0, 3);
      return {
        isOpen: false,
        headline: `Closed · Opens ${shortDay} ${formatTime12h(entry.openTime)}`,
      };
    }
  }

  return { isOpen: false, headline: "Closed" };
}
