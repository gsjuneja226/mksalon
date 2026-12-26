import { describe, it, expect } from "vitest";
import { fromZonedTime } from "date-fns-tz";
import {
  computeDayAvailability,
  type AvailabilityInput,
} from "@/lib/availability/engine";

const TZ = "America/New_York";

function baseInput(overrides: Partial<AvailabilityInput> = {}): AvailabilityInput {
  return {
    dateStr: "2026-12-21", // Monday
    now: fromZonedTime("2026-12-20T10:00:00", TZ),
    services: [
      {
        id: "srv-brow",
        durationMinutes: 30,
        bufferMinutes: 0,
        maxConcurrent: 2,
        allowedDaysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        openFromDateStr: null,
        openUntilDateStr: null,
      },
    ],
    selectedStaffId: null,
    staffList: [
      { id: "st-1", name: "Maya", qualifiedServiceIds: ["srv-brow"] },
      { id: "st-2", name: "Sofia", qualifiedServiceIds: ["srv-brow"] },
    ],
    workingHours: [
      {
        scope: "STORE",
        staffId: null,
        dayOfWeek: 1,
        isOpen: true,
        openTime: "10:00",
        closeTime: "12:00",
        breakStart: null,
        breakEnd: null,
      },
    ],
    specialHours: [],
    holidays: [],
    closures: [],
    blockedPeriods: [],
    timeOffs: [],
    capacity: {
      maxConcurrentStore: 3,
      maxConcurrentPerSlot: 3,
      maxBookingsPerDay: 20,
      maxPerStaffPerDay: 10,
    },
    bookingWindow: {
      openFromDateStr: null,
      openUntilDateStr: null,
      rollingMaxAdvanceDays: 60,
    },
    existingBookings: [],
    policy: {
      timezone: TZ,
      slotIntervalMinutes: 30,
      minNoticeHours: 2,
      sameDayCutoffMinutes: 60,
    },
    storeStatusMode: "OPEN",
    ...overrides,
  };
}

describe("computeDayAvailability", () => {
  it("returns available slots within open store hours", () => {
    const res = computeDayAvailability(baseInput());
    expect(res.available).toBe(true);
    expect(res.slots.map((s) => s.label)).toEqual([
      "10:00 AM",
      "10:30 AM",
      "11:00 AM",
      "11:30 AM",
    ]);
  });

  it("rejects past dates", () => {
    const res = computeDayAvailability(baseInput({ dateStr: "2026-12-19" }));
    expect(res.available).toBe(false);
    expect(res.disabledReason).toBe("Past date");
  });

  it("disables today when store status is FULL", () => {
    const res = computeDayAvailability(
      baseInput({
        dateStr: "2026-12-20",
        storeStatusMode: "FULL",
      })
    );
    expect(res.available).toBe(false);
    expect(res.disabledReason).toBe("Fully booked");
  });

  it("disables all dates when store status is BOOKING_PAUSED", () => {
    const res = computeDayAvailability(
      baseInput({ storeStatusMode: "BOOKING_PAUSED" })
    );
    expect(res.available).toBe(false);
    expect(res.disabledReason).toBe("Online booking paused");
  });

  it("excludes blocked store periods", () => {
    const res = computeDayAvailability(
      baseInput({
        blockedPeriods: [
          {
            id: "blk-1",
            scope: "STORE",
            staffId: null,
            serviceId: null,
            startAt: fromZonedTime("2026-12-21T10:30:00", TZ),
            endAt: fromZonedTime("2026-12-21T11:30:00", TZ),
            recurrence: "NONE",
            recurrenceEndDateStr: null,
            capacityOverride: null,
            reason: "Team meeting",
          },
        ],
      })
    );
    expect(res.slots.map((s) => s.label)).toEqual(["10:00 AM", "11:30 AM"]);
  });

  it("enforces per-service maxConcurrent and overlap prevention", () => {
    const res = computeDayAvailability(
      baseInput({
        services: [
          {
            id: "srv-lash",
            durationMinutes: 30,
            bufferMinutes: 0,
            maxConcurrent: 1,
            allowedDaysOfWeek: [1],
            openFromDateStr: null,
            openUntilDateStr: null,
          },
        ],
        staffList: [
          { id: "st-1", name: "Maya", qualifiedServiceIds: ["srv-lash"] },
          { id: "st-2", name: "Sofia", qualifiedServiceIds: ["srv-lash"] },
        ],
        existingBookings: [
          {
            id: "bk-1",
            staffId: "st-1",
            startTime: fromZonedTime("2026-12-21T10:00:00", TZ),
            endTime: fromZonedTime("2026-12-21T10:30:00", TZ),
            serviceIds: ["srv-lash"],
            bufferMinutes: 0,
          },
        ],
      })
    );
    // 10:00 AM is unavailable because maxConcurrent for srv-lash is 1
    expect(res.slots.map((s) => s.label)).not.toContain("10:00 AM");
    expect(res.slots.map((s) => s.label)).toContain("10:30 AM");
  });

  it("handles DST spring-forward date cleanly", () => {
    const res = computeDayAvailability(
      baseInput({
        dateStr: "2026-03-08", // Sunday DST spring-forward in America/New_York
        now: fromZonedTime("2026-03-07T10:00:00", TZ),
        workingHours: [
          {
            scope: "STORE",
            staffId: null,
            dayOfWeek: 0,
            isOpen: true,
            openTime: "11:00",
            closeTime: "13:00",
            breakStart: null,
            breakEnd: null,
          },
        ],
      })
    );
    expect(res.available).toBe(true);
    expect(res.slots[0]?.label).toBe("11:00 AM");
  });

  it("blocks Sundays when blockSundays is enabled", () => {
    const res = computeDayAvailability(
      baseInput({
        dateStr: "2026-12-20", // Sunday
        now: fromZonedTime("2026-12-19T10:00:00", TZ),
        blockSundays: true,
      })
    );
    expect(res.available).toBe(false);
    expect(res.disabledReason).toBe("Closed on Sundays");
  });

  it("enforces 24-hour rolling booking window", () => {
    const res = computeDayAvailability(
      baseInput({
        dateStr: "2026-12-21",
        now: fromZonedTime("2026-12-20T10:30:00", TZ),
        bookingWindow: {
          openFromDateStr: null,
          openUntilDateStr: null,
          rollingMaxAdvanceDays: 1,
          maxAdvanceHours: 24,
        },
      })
    );
    expect(res.available).toBe(true);
    // 11:00 AM and 11:30 AM are beyond 24h from 10:30 AM Dec 20
    expect(res.slots.map((s) => s.label)).toEqual(["10:00 AM", "10:30 AM"]);
  });

  it("reduces available capacity by occupiedSlots on today", () => {
    const res = computeDayAvailability(
      baseInput({
        dateStr: "2026-12-21",
        now: fromZonedTime("2026-12-21T07:00:00", TZ),
        occupiedSlots: 4,
        capacity: {
          maxConcurrentStore: 4,
          maxConcurrentPerSlot: 4,
          maxBookingsPerDay: 24,
          maxPerStaffPerDay: 10,
        },
      })
    );
    expect(res.slots).toEqual([]);
  });

  it("blocks dates beyond the 2-day rolling booking window in Ohio time", () => {
    const res = computeDayAvailability(
      baseInput({
        dateStr: "2026-12-29", // 3 days after Dec 26
        now: fromZonedTime("2026-12-26T10:00:00", TZ),
        bookingWindow: {
          openFromDateStr: null,
          openUntilDateStr: null,
          rollingMaxAdvanceDays: 2,
        },
        workingHours: [
          {
            scope: "STORE",
            staffId: null,
            dayOfWeek: 2, // Tuesday
            isOpen: true,
            openTime: "10:00",
            closeTime: "18:00",
            breakStart: null,
            breakEnd: null,
          },
        ],
      })
    );
    expect(res.available).toBe(false);
    expect(res.disabledReason).toBe("Bookings are open for the next 2 days only");
  });

  it("allows booking on day +2 within Ohio salon hours", () => {
    const res = computeDayAvailability(
      baseInput({
        dateStr: "2026-12-28", // Monday, 2 days after Saturday Dec 26
        now: fromZonedTime("2026-12-26T22:00:00", TZ),
        bookingWindow: {
          openFromDateStr: null,
          openUntilDateStr: null,
          rollingMaxAdvanceDays: 2,
        },
        workingHours: [
          {
            scope: "STORE",
            staffId: null,
            dayOfWeek: 1, // Monday
            isOpen: true,
            openTime: "10:00",
            closeTime: "18:00",
            breakStart: null,
            breakEnd: null,
          },
        ],
      })
    );
    expect(res.available).toBe(true);
    expect(res.slots[0]?.label).toBe("10:00 AM");
    expect(res.slots[res.slots.length - 1]?.label).toBe("5:30 PM");
  });

  it("prevents overlapping with an existing booking buffer window", () => {
    const res = computeDayAvailability(
      baseInput({
        staffList: [{ id: "st-1", name: "Maya", qualifiedServiceIds: ["srv-brow"] }],
        existingBookings: [
          {
            id: "bk-buf",
            staffId: "st-1",
            startTime: fromZonedTime("2026-12-21T10:00:00", TZ),
            endTime: fromZonedTime("2026-12-21T10:30:00", TZ),
            serviceIds: ["srv-brow"],
            bufferMinutes: 15, // Holds until 10:45 AM
          },
        ],
      })
    );
    expect(res.slots.map((s) => s.label)).toEqual(["11:00 AM", "11:30 AM"]);
  });

  it("does not apply a stricter service cap to a different combined service", () => {
    const res = computeDayAvailability(
      baseInput({
        services: [
          {
            id: "srv-brow",
            durationMinutes: 15,
            bufferMinutes: 0,
            maxConcurrent: 2,
            allowedDaysOfWeek: [1],
            openFromDateStr: null,
            openUntilDateStr: null,
          },
          {
            id: "srv-lash",
            durationMinutes: 15,
            bufferMinutes: 0,
            maxConcurrent: 1,
            allowedDaysOfWeek: [1],
            openFromDateStr: null,
            openUntilDateStr: null,
          },
        ],
        staffList: [
          { id: "st-1", name: "Maya", qualifiedServiceIds: ["srv-brow", "srv-lash"] },
          { id: "st-2", name: "Sofia", qualifiedServiceIds: ["srv-brow", "srv-lash"] },
        ],
        existingBookings: [
          {
            id: "bk-brow",
            staffId: "st-1",
            startTime: fromZonedTime("2026-12-21T10:00:00", TZ),
            endTime: fromZonedTime("2026-12-21T10:30:00", TZ),
            serviceIds: ["srv-brow"],
            bufferMinutes: 0,
          },
        ],
      })
    );
    // srv-brow has 1/2 used and srv-lash has 0/1 used, so Sofia can take 10:00 AM
    expect(res.slots.map((s) => s.label)).toContain("10:00 AM");
  });
});
