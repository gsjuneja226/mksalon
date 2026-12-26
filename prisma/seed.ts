import { PrismaClient, UserRole, ScheduleScope, BookingStatus, BookingSource } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  DEMO_CATEGORIES,
  DEMO_FAQS,
  DEMO_REVIEWS,
  DEMO_SERVICES,
  DEMO_STAFF,
} from "../src/lib/data/demo-seed";
import { SALON_CONFIG } from "../src/lib/config/salon";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding MK Salon & Spa database...");

  const ownerEmail = process.env.SEED_OWNER_EMAIL || "mkthreadings@gmail.com";
  const ownerPassword = process.env.SEED_OWNER_PASSWORD || "Jalandhar@$1270";
  const staffPassword = process.env.SEED_STAFF_PASSWORD || "StaffChangeMe123!";
  const demoCustomerEmail =
    process.env.SEED_DEMO_CUSTOMER_EMAIL || "claire.bennett@example.com";

  // 1. Owner User
  const ownerHash = await bcrypt.hash(ownerPassword, 6);
  await prisma.user.deleteMany({
    where: { email: "owner@mksalonandspa.com" },
  });
  const ownerUser = await prisma.user.upsert({
    where: { email: ownerEmail },
    update: { name: "Mikky Kaur", role: UserRole.OWNER, passwordHash: ownerHash },
    create: {
      email: ownerEmail,
      name: "Mikky Kaur",
      passwordHash: ownerHash,
      role: UserRole.OWNER,
    },
  });

  // 2. Staff Users & Staff Profiles (cost 6 keeps bcrypt fast on Cloudflare Workers)
  const staffHash = await bcrypt.hash(staffPassword, 6);
  const staffEmails = [
    ownerEmail,
    "sofia@mksalonandspa.com",
    "elena@mksalonandspa.com",
  ];

  const staffRecords = [];
  for (let i = 0; i < DEMO_STAFF.length; i++) {
    const s = DEMO_STAFF[i];
    const email = staffEmails[i] || `staff${i + 1}@mksalonandspa.com`;
    const user =
      i === 0
        ? ownerUser
        : await prisma.user.upsert({
            where: { email },
            update: { name: s.name, role: UserRole.STAFF },
            create: {
              email,
              name: s.name,
              passwordHash: staffHash,
              role: UserRole.STAFF,
            },
          });

    const staff = await prisma.staff.upsert({
      where: { id: s.id },
      update: {
        name: s.name,
        roleTitle: s.roleTitle,
        bio: s.bio,
        accentTint: s.accentTint,
        sortOrder: i,
        userId: user.id,
      },
      create: {
        id: s.id,
        userId: user.id,
        name: s.name,
        roleTitle: s.roleTitle,
        bio: s.bio,
        accentTint: s.accentTint,
        sortOrder: i,
      },
    });
    staffRecords.push(staff);
  }

  // 3. Store Working Hours (replace store scope cleanly)
  await prisma.workingHours.deleteMany({ where: { scope: ScheduleScope.STORE } });
  for (const h of SALON_CONFIG.weeklyHours) {
    await prisma.workingHours.create({
      data: {
        scope: ScheduleScope.STORE,
        dayOfWeek: h.dayOfWeek,
        isOpen: Boolean(h.openTime && h.closeTime),
        openTime: h.openTime,
        closeTime: h.closeTime,
      },
    });
  }

  // Per-staff working hours (default matching store hours)
  for (const staff of staffRecords) {
    const existingCount = await prisma.workingHours.count({
      where: { scope: ScheduleScope.STAFF, staffId: staff.id },
    });
    if (existingCount === 0) {
      for (const h of SALON_CONFIG.weeklyHours) {
        await prisma.workingHours.create({
          data: {
            scope: ScheduleScope.STAFF,
            staffId: staff.id,
            dayOfWeek: h.dayOfWeek,
            isOpen: Boolean(h.openTime && h.closeTime),
            openTime: h.openTime,
            closeTime: h.closeTime,
            breakStart: "13:30",
            breakEnd: "14:00",
          },
        });
      }
    }
  }

  // 4. Service Categories & Services
  const categoryMap = new Map<string, string>();
  for (let i = 0; i < DEMO_CATEGORIES.length; i++) {
    const cat = DEMO_CATEGORIES[i];
    const record = await prisma.serviceCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, summary: cat.summary, sortOrder: i },
      create: {
        slug: cat.slug,
        name: cat.name,
        summary: cat.summary,
        sortOrder: i,
      },
    });
    categoryMap.set(cat.slug, record.id);
  }

  for (let i = 0; i < DEMO_SERVICES.length; i++) {
    const srv = DEMO_SERVICES[i];
    const categoryId = categoryMap.get(srv.categorySlug);
    if (!categoryId) continue;

    await prisma.service.upsert({
      where: { slug: srv.slug },
      update: {
        name: srv.name,
        shortDescription: srv.shortDescription,
        description: srv.description,
        durationMinutes: srv.durationMinutes,
        bufferMinutes: srv.bufferMinutes,
        priceCents: srv.priceCents,
        isDemoPrice: srv.isDemoPrice,
        featured: srv.featured,
        maxConcurrent: srv.maxConcurrent,
        whatToExpect: srv.whatToExpect,
        sortOrder: i,
      },
      create: {
        id: srv.id,
        slug: srv.slug,
        categoryId,
        name: srv.name,
        shortDescription: srv.shortDescription,
        description: srv.description,
        durationMinutes: srv.durationMinutes,
        bufferMinutes: srv.bufferMinutes,
        priceCents: srv.priceCents,
        isDemoPrice: srv.isDemoPrice,
        featured: srv.featured,
        maxConcurrent: srv.maxConcurrent,
        whatToExpect: srv.whatToExpect,
        sortOrder: i,
      },
    });

    // Assign qualified staff by specialty
    for (const staff of staffRecords) {
      const assign =
        staff.id === "staff-maya" ||
        (staff.id === "staff-sofia" && srv.categorySlug === "lashes") ||
        (staff.id === "staff-elena" && srv.categorySlug === "facials");
      if (assign) {
        await prisma.staffService.upsert({
          where: {
            staffId_serviceId: { staffId: staff.id, serviceId: srv.id },
          },
          update: {},
          create: { staffId: staff.id, serviceId: srv.id },
        });
      }
    }
  }

  // 5. Capacity Rule, Booking Window, Store Status
  const capCount = await prisma.capacityRule.count();
  if (capCount === 0) {
    await prisma.capacityRule.create({
      data: {
        name: "Default Salon Capacity",
        maxConcurrentStore: 4,
        maxConcurrentPerSlot: 4,
        maxBookingsPerDay: 24,
        maxPerStaffPerDay: 10,
        active: true,
      },
    });
  }

  const winCount = await prisma.bookingWindow.count();
  if (winCount === 0) {
    await prisma.bookingWindow.create({
      data: {
        rollingMaxAdvanceDays: 2,
        releaseScheduleNote: "Appointments open for today and the next 2 days (Ohio time).",
        active: true,
      },
    });
  }

  const statusCount = await prisma.storeStatus.count();
  if (statusCount === 0) {
    await prisma.storeStatus.create({
      data: {
        mode: "OPEN",
        message: "Accepting online bookings · Walk-ins welcome as space allows",
        setByUserId: ownerUser.id,
      },
    });
  }

  // 6. Settings
  const defaultSettings: Record<string, string> = {
    slotIntervalMinutes: "15",
    minNoticeHours: "2",
    sameDayCutoffMinutes: "60",
    cancellationHours: "24",
    lateArrivalGraceMinutes: "10",
    maxReschedules: "2",
    maxActiveBookingsPerCustomer: "3",
    maxBookingsPerCustomerPerDay: "2",
    maxNoShowStrikes: "3",
    approvalMode: "MANUAL",
    pendingExpiryHours: "12",
    waitlistClaimMinutes: "15",
    salonName: SALON_CONFIG.name,
    salonAddress: SALON_CONFIG.address.full,
    salonPhone: SALON_CONFIG.phone.display,
    salonEmail: SALON_CONFIG.email.display,
    salonTimezone: SALON_CONFIG.timezone,
  };

  for (const [key, value] of Object.entries(defaultSettings)) {
    await prisma.setting.upsert({
      where: { key },
      update: {},
      create: { key, value },
    });
  }

  // 7. Testimonials, FAQs, Gallery & Offer
  const reviewCount = await prisma.testimonial.count();
  if (reviewCount === 0) {
    for (let i = 0; i < DEMO_REVIEWS.length; i++) {
      const r = DEMO_REVIEWS[i];
      await prisma.testimonial.create({
        data: {
          authorName: r.authorName,
          serviceLabel: r.serviceLabel,
          rating: r.rating,
          quote: r.quote,
          isSample: r.isSample,
          featured: true,
          sortOrder: i,
        },
      });
    }
  }

  const faqCount = await prisma.faq.count();
  if (faqCount === 0) {
    for (let i = 0; i < DEMO_FAQS.length; i++) {
      const f = DEMO_FAQS[i];
      await prisma.faq.create({
        data: {
          category: f.category,
          question: f.question,
          answer: f.answer,
          sortOrder: i,
        },
      });
    }
  }

  // 8. Demo Customer & Sample Booking
  const demoCustomer = await prisma.customer.upsert({
    where: { email: demoCustomerEmail },
    update: {},
    create: {
      email: demoCustomerEmail,
      name: "Claire Bennett",
      phone: "(614) 555-0148",
      verifiedEmail: true,
      verifiedAt: new Date(),
    },
  });

  const existingBooking = await prisma.booking.findUnique({
    where: { reference: "MK-2026-1001" },
  });

  if (!existingBooking) {
    const firstStaff = await prisma.staff.findFirst({ orderBy: { sortOrder: "asc" } });
    const firstService = await prisma.service.findFirst({ orderBy: { sortOrder: "asc" } });

    if (firstStaff && firstService) {
      const tomorrow = new Date();
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      tomorrow.setUTCHours(15, 0, 0, 0); // 10:00 AM EST / 11:00 AM EDT
      const endTime = new Date(
        tomorrow.getTime() + firstService.durationMinutes * 60 * 1000
      );

      await prisma.booking.create({
        data: {
          reference: "MK-2026-1001",
          customerId: demoCustomer.id,
          staffId: firstStaff.id,
          status: BookingStatus.PENDING_APPROVAL,
          source: BookingSource.ONLINE,
          startTime: tomorrow,
          endTime,
          totalDurationMinutes: firstService.durationMinutes,
          totalPriceCents: firstService.priceCents,
          notes: "Demo seeded appointment",
          items: {
            create: {
              serviceId: firstService.id,
              staffId: firstStaff.id,
              serviceNameSnapshot: firstService.name,
              durationMinutesSnapshot: firstService.durationMinutes,
              bufferMinutesSnapshot: firstService.bufferMinutes,
              priceCentsSnapshot: firstService.priceCents,
            },
          },
        },
      });
    }
  }

  console.log("Seed complete.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
