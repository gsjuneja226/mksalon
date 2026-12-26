import { BookingStatus, WalkInStatus } from "@prisma/client";
import { getCurrentScheduleStatus } from "@/lib/config/salon";
import { prisma } from "./prisma";
import {
  DEMO_CATEGORIES,
  DEMO_FAQS,
  DEMO_REVIEWS,
  DEMO_SERVICES,
  DEMO_STAFF,
  DEMO_STORE_STATUS,
  type DemoFaq,
  type DemoReview,
  type DemoService,
  type DemoStaff,
  type PublicStoreStatus,
  type ServiceCategorySlug,
} from "@/lib/data/demo-seed";

const PUBLIC_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const STATUS_CACHE_TTL_MS = 20 * 1000; // 20 seconds (keeps live chair/stop updates snappy)

type CacheEntry<T> = { value: T; expiresAt: number };
const memoryCache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T, ttlMs: number): T {
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
}

export function clearPublicDataCache() {
  memoryCache.clear();
}

function hasDatabaseUrl(): boolean {
  const url = process.env.DATABASE_URL;
  return Boolean(url && !url.includes("user:password@localhost"));
}

function getLiveFallbackStatus(): PublicStoreStatus {
  const schedule = getCurrentScheduleStatus();
  return {
    ...DEMO_STORE_STATUS,
    mode: schedule.isOpen ? "OPEN" : "CLOSED_NOW",
    headline: schedule.headline,
    bookingEnabledToday: schedule.isOpen,
    bookingEnabledFuture: true,
  };
}

export async function getPublicStoreStatus(): Promise<PublicStoreStatus> {
  if (!hasDatabaseUrl()) {
    return getLiveFallbackStatus();
  }

  const cached = getCached<PublicStoreStatus>("storeStatus");
  if (cached) return cached;

  try {
    const record = await prisma.storeStatus.findFirst({
      orderBy: { updatedAt: "desc" },
    });

    if (!record) return setCached("storeStatus", getLiveFallbackStatus(), STATUS_CACHE_TTL_MS);

    // Check if autoRevertAt has elapsed
    if (record.autoRevertAt && record.autoRevertAt <= new Date()) {
      return getLiveFallbackStatus();
    }

    const mode = record.mode;
    const now = new Date();
    const [onlineNowCount, activeWalkIns] = await Promise.all([
      prisma.booking.count({
        where: {
          startTime: { lte: now },
          endTime: { gt: now },
          status: { in: [BookingStatus.CONFIRMED, BookingStatus.PENDING_APPROVAL] },
        },
      }),
      prisma.walkInQueueEntry.findMany({
        where: { status: WalkInStatus.WAITING },
        select: { createdAt: true, estimatedWaitMinutes: true },
      }),
    ]);
    const walkInsNowCount = activeWalkIns.filter(
      (w) => w.createdAt.getTime() + w.estimatedWaitMinutes * 60 * 1000 > now.getTime()
    ).length;
    const occupied = Math.max(
      0,
      Math.min(4, Math.max(record.occupiedSlots ?? 0, onlineNowCount + walkInsNowCount))
    );
    if (mode === "OPEN") {
      const schedule = getCurrentScheduleStatus();
      if (!schedule.isOpen) {
        return {
          mode: "CLOSED_NOW",
          headline: schedule.headline,
          detail: record.message,
          waitMinutes: record.waitMinutes,
          occupiedSlots: occupied,
          totalSlots: 4,
          reopensAtLabel: null,
          bookingEnabledToday: false,
          bookingEnabledFuture: true,
        };
      }
      if (occupied >= 4) {
        return {
          mode: "FULL",
          headline: "All 4 stations full right now",
          detail: record.message,
          waitMinutes: record.waitMinutes,
          occupiedSlots: occupied,
          totalSlots: 4,
          reopensAtLabel: null,
          bookingEnabledToday: false,
          bookingEnabledFuture: true,
        };
      }
      return setCached(
        "storeStatus",
        {
          mode: "OPEN",
          headline:
            occupied > 0
              ? `Open now · ${4 - occupied} of 4 spots open`
              : schedule.headline,
          detail: record.message,
          waitMinutes: record.waitMinutes,
          occupiedSlots: occupied,
          totalSlots: 4,
          reopensAtLabel: null,
          bookingEnabledToday: true,
          bookingEnabledFuture: true,
        },
        STATUS_CACHE_TTL_MS
      );
    }

    const waitText = record.waitMinutes ? ` · about ${record.waitMinutes} min wait` : "";
    const reopenText = record.reopensAt
      ? `Reopens ${record.reopensAt.toLocaleString("en-US", {
          weekday: "short",
          hour: "numeric",
          minute: "2-digit",
        })}`
      : null;

    const headlineMap: Record<typeof mode, string> = {
      BUSY: `Busy${waitText}`,
      FULL: "Fully booked today",
      BOOKING_PAUSED: "Online booking paused",
      CLOSED_NOW: reopenText ? `Closed · ${reopenText}` : "Closed now",
      CLOSED_TODAY: "Closed today",
      CLOSED_RANGE: reopenText ? `Closed · ${reopenText}` : "Temporarily closed",
    };

    return setCached(
      "storeStatus",
      {
        mode,
        headline: headlineMap[mode],
        detail: record.message,
        waitMinutes: record.waitMinutes,
        reopensAtLabel: reopenText,
        bookingEnabledToday: mode === "BUSY",
        bookingEnabledFuture: mode !== "BOOKING_PAUSED" && mode !== "CLOSED_RANGE",
      },
      STATUS_CACHE_TTL_MS
    );
  } catch {
    return getLiveFallbackStatus();
  }
}

export async function getPublicServices(): Promise<DemoService[]> {
  if (!hasDatabaseUrl()) {
    return DEMO_SERVICES;
  }

  const cached = getCached<DemoService[]>("services");
  if (cached) return cached;

  try {
    const rows = await prisma.service.findMany({
      where: { active: true },
      include: { category: true },
      orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }],
    });

    if (rows.length === 0) return DEMO_SERVICES;

    return setCached(
      "services",
      rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        categorySlug: row.category.slug as ServiceCategorySlug,
        categoryName: row.category.name,
        name: row.name,
        shortDescription: row.shortDescription,
        description: row.description,
        durationMinutes: row.durationMinutes,
        bufferMinutes: row.bufferMinutes,
        priceCents: row.priceCents,
        isDemoPrice: row.isDemoPrice,
        featured: row.featured,
        maxConcurrent: row.maxConcurrent,
        whatToExpect: row.whatToExpect,
      })),
      PUBLIC_CACHE_TTL_MS
    );
  } catch {
    return DEMO_SERVICES;
  }
}

export async function getPublicCategories() {
  if (!hasDatabaseUrl()) {
    return DEMO_CATEGORIES;
  }

  const cached = getCached<typeof DEMO_CATEGORIES>("categories");
  if (cached) return cached;

  try {
    const rows = await prisma.serviceCategory.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
    });

    if (rows.length === 0) return DEMO_CATEGORIES;

    return setCached(
      "categories",
      rows.map((r) => ({
        slug: r.slug as ServiceCategorySlug,
        name: r.name,
        summary: r.summary,
      })),
      PUBLIC_CACHE_TTL_MS
    );
  } catch {
    return DEMO_CATEGORIES;
  }
}

export async function getPublicStaff(): Promise<DemoStaff[]> {
  if (!hasDatabaseUrl()) {
    return DEMO_STAFF;
  }

  const cached = getCached<DemoStaff[]>("staff");
  if (cached) return cached;

  try {
    const rows = await prisma.staff.findMany({
      where: { active: true },
      include: {
        services: {
          include: { service: true },
        },
      },
      orderBy: { sortOrder: "asc" },
    });

    if (rows.length === 0) return DEMO_STAFF;

    return setCached(
      "staff",
      rows.map((r) => ({
        id: r.id,
        name: r.name,
        roleTitle: r.roleTitle,
        bio: r.bio,
        specialties: r.services.slice(0, 3).map((s) => s.service.name),
        accentTint: r.accentTint,
      })),
      PUBLIC_CACHE_TTL_MS
    );
  } catch {
    return DEMO_STAFF;
  }
}

export async function getPublicReviews(): Promise<DemoReview[]> {
  if (!hasDatabaseUrl()) {
    return DEMO_REVIEWS;
  }

  const cached = getCached<DemoReview[]>("reviews");
  if (cached) return cached;

  try {
    const rows = await prisma.testimonial.findMany({
      where: { active: true },
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }],
    });

    if (rows.length === 0) return DEMO_REVIEWS;

    return setCached(
      "reviews",
      rows.map((r) => ({
        id: r.id,
        authorName: r.authorName,
        serviceLabel: r.serviceLabel,
        rating: r.rating,
        quote: r.quote,
        isSample: r.isSample,
      })),
      PUBLIC_CACHE_TTL_MS
    );
  } catch {
    return DEMO_REVIEWS;
  }
}

export async function getPublicFaqs(): Promise<DemoFaq[]> {
  if (!hasDatabaseUrl()) {
    return DEMO_FAQS;
  }

  const cached = getCached<DemoFaq[]>("faqs");
  if (cached) return cached;

  try {
    const rows = await prisma.faq.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
    });

    if (rows.length === 0) return DEMO_FAQS;

    return setCached(
      "faqs",
      rows.map((r) => ({
        id: r.id,
        category: r.category as DemoFaq["category"],
        question: r.question,
        answer: r.answer,
      })),
      PUBLIC_CACHE_TTL_MS
    );
  } catch {
    return DEMO_FAQS;
  }
}
