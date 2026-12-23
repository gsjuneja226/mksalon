import { BookingStatus, WalkInStatus } from "@prisma/client";
import { fromZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/db/prisma";
import { SALON_CONFIG } from "@/lib/config/salon";
import {
  computeDayAvailability,
  type DayAvailabilityResult,
} from "./engine";

export async function getDayAvailabilityFromDb(params: {
  dateStr: string;
  serviceIds: string[];
  staffId: string | null;
}): Promise<DayAvailabilityResult> {
  const { dateStr, serviceIds, staffId } = params;
  const tz = SALON_CONFIG.timezone;

  const dayStartUtc = fromZonedTime(`${dateStr}T00:00:00`, tz);
  const dayEndUtc = fromZonedTime(`${dateStr}T23:59:59`, tz);

  // Batch queries in groups of <=5 so Cloudflare Workers Free Tier stays within
  // its 6 simultaneous open subrequest/connection limit.
  const [services, staffList, workingHours, specialHours, holidays] =
    await Promise.all([
      prisma.service.findMany({
        where: { id: { in: serviceIds }, active: true },
      }),
      prisma.staff.findMany({
        where: { active: true },
        include: { services: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.workingHours.findMany(),
      prisma.specialHours.findMany({
        where: { date: new Date(`${dateStr}T00:00:00.000Z`) },
      }),
      prisma.holiday.findMany({
        where: { date: new Date(`${dateStr}T00:00:00.000Z`) },
      }),
    ]);

  const [closures, blockedPeriods, timeOffs, capacityRule, bookingWindow] =
    await Promise.all([
      prisma.closureRange.findMany({ where: { active: true } }),
      prisma.blockedPeriod.findMany(),
      prisma.timeOff.findMany({
        where: { startAt: { lte: dayEndUtc }, endAt: { gte: dayStartUtc } },
      }),
      prisma.capacityRule.findFirst({ where: { active: true } }),
      prisma.bookingWindow.findFirst({ where: { active: true } }),
    ]);

  const [storeStatus, settings, existingBookings, activeWalkIns] =
    await Promise.all([
      prisma.storeStatus.findFirst({ orderBy: { updatedAt: "desc" } }),
      prisma.setting.findMany(),
      prisma.booking.findMany({
        where: {
          startTime: { gte: dayStartUtc, lte: dayEndUtc },
          status: {
            in: [
              BookingStatus.CONFIRMED,
              BookingStatus.PENDING_APPROVAL,
              BookingStatus.RESCHEDULE_PROPOSED,
            ],
          },
        },
        include: { items: true },
      }),
      prisma.walkInQueueEntry.findMany({
        where: { status: WalkInStatus.WAITING },
      }),
    ]);

  const now = new Date();
  const walkInHolds = activeWalkIns
    .map((w) => {
      const startTime = w.createdAt;
      const endTime = new Date(
        w.createdAt.getTime() + w.estimatedWaitMinutes * 60 * 1000
      );
      return { id: `walkin-${w.id}`, startTime, endTime };
    })
    .filter(
      (w) =>
        w.endTime > now &&
        w.startTime < dayEndUtc &&
        w.endTime > dayStartUtc
    );

  const settingMap = new Map(settings.map((s) => [s.key, s.value]));

  return computeDayAvailability({
    dateStr,
    now: new Date(),
    services: services.map((s) => ({
      id: s.id,
      durationMinutes: s.durationMinutes,
      bufferMinutes: s.bufferMinutes,
      maxConcurrent: s.maxConcurrent,
      allowedDaysOfWeek: s.allowedDaysOfWeek,
      openFromDateStr: s.openFromDate ? s.openFromDate.toISOString().slice(0, 10) : null,
      openUntilDateStr: s.openUntilDate ? s.openUntilDate.toISOString().slice(0, 10) : null,
    })),
    selectedStaffId: staffId,
    staffList: staffList.map((st) => ({
      id: st.id,
      name: st.name,
      qualifiedServiceIds:
        st.services.length > 0
          ? st.services.map((x) => x.serviceId)
          : serviceIds,
    })),
    workingHours: [
      ...SALON_CONFIG.weeklyHours.map((h) => ({
        scope: "STORE" as const,
        staffId: null,
        dayOfWeek: h.dayOfWeek,
        isOpen: Boolean(h.openTime && h.closeTime),
        openTime: h.openTime,
        closeTime: h.closeTime,
        breakStart: null,
        breakEnd: null,
      })),
      ...workingHours
        .filter((w) => w.scope === "STAFF")
        .map((w) => ({
          scope: "STAFF" as const,
          staffId: w.staffId,
          dayOfWeek: w.dayOfWeek,
          isOpen: w.isOpen,
          openTime: w.openTime,
          closeTime: w.closeTime,
          breakStart: w.breakStart,
          breakEnd: w.breakEnd,
        })),
    ],
    specialHours: specialHours.map((s) => ({
      dateStr: s.date.toISOString().slice(0, 10),
      scope: s.scope === "STAFF" ? "STAFF" : "STORE",
      staffId: s.staffId,
      isOpen: s.isOpen,
      openTime: s.openTime,
      closeTime: s.closeTime,
    })),
    holidays: holidays.map((h) => ({
      dateStr: h.date.toISOString().slice(0, 10),
      name: h.name,
      isClosed: h.isClosed,
      openTime: h.openTime,
      closeTime: h.closeTime,
    })),
    closures: closures.map((c) => ({
      startDateStr: c.startDate.toISOString().slice(0, 10),
      endDateStr: c.endDate.toISOString().slice(0, 10),
      reason: c.reason,
    })),
    blockedPeriods: blockedPeriods.map((b) => ({
      id: b.id,
      scope: b.scope,
      staffId: b.staffId,
      serviceId: b.serviceId,
      startAt: b.startAt,
      endAt: b.endAt,
      recurrence: b.recurrence,
      recurrenceEndDateStr: b.recurrenceEndDate
        ? b.recurrenceEndDate.toISOString().slice(0, 10)
        : null,
      capacityOverride: b.capacityOverride,
      reason: b.reason,
    })),
    timeOffs: timeOffs.map((t) => ({
      staffId: t.staffId,
      startAt: t.startAt,
      endAt: t.endAt,
    })),
    capacity: {
      maxConcurrentStore: capacityRule?.maxConcurrentStore ?? 4,
      maxConcurrentPerSlot: capacityRule?.maxConcurrentPerSlot ?? 4,
      maxBookingsPerDay: capacityRule?.maxBookingsPerDay ?? 24,
      maxPerStaffPerDay: capacityRule?.maxPerStaffPerDay ?? 10,
    },
    bookingWindow: {
      openFromDateStr: bookingWindow?.openFromDate
        ? bookingWindow.openFromDate.toISOString().slice(0, 10)
        : null,
      openUntilDateStr: bookingWindow?.openUntilDate
        ? bookingWindow.openUntilDate.toISOString().slice(0, 10)
        : null,
      rollingMaxAdvanceDays: bookingWindow?.rollingMaxAdvanceDays ?? 60,
      maxAdvanceHours: null,
    },
    existingBookings: [
      ...existingBookings.map((b) => ({
        id: b.id,
        staffId: b.staffId,
        startTime: b.startTime,
        endTime: b.endTime,
        serviceIds: b.items.map((i) => i.serviceId),
        bufferMinutes: b.items.reduce((max, i) => Math.max(max, i.bufferMinutesSnapshot), 0),
      })),
      ...walkInHolds.map((w) => ({
        id: w.id,
        staffId: null,
        startTime: w.startTime,
        endTime: w.endTime,
        serviceIds: [],
        bufferMinutes: 0,
      })),
    ],
    policy: {
      timezone: settingMap.get("salonTimezone") || tz,
      slotIntervalMinutes: Number(settingMap.get("slotIntervalMinutes") || "15"),
      minNoticeHours: 0,
      sameDayCutoffMinutes: 0,
    },
    occupiedSlots:
      storeStatus && (!storeStatus.autoRevertAt || storeStatus.autoRevertAt > new Date())
        ? storeStatus.occupiedSlots
        : 0,
    blockSundays: true,
    storeStatusMode:
      storeStatus && (!storeStatus.autoRevertAt || storeStatus.autoRevertAt > new Date())
        ? storeStatus.mode
        : "OPEN",
  });
}
