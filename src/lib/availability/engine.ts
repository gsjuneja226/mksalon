import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export type BlockScope = "STORE" | "STAFF" | "SERVICE";
export type Recurrence = "NONE" | "WEEKLY";

export interface EngineWorkingHours {
  scope: "STORE" | "STAFF";
  staffId: string | null;
  dayOfWeek: number; // 0..6
  isOpen: boolean;
  openTime: string | null; // "10:00"
  closeTime: string | null; // "19:00"
  breakStart: string | null;
  breakEnd: string | null;
}

export interface EngineSpecialHours {
  dateStr: string; // "YYYY-MM-DD"
  scope: "STORE" | "STAFF";
  staffId: string | null;
  isOpen: boolean;
  openTime: string | null;
  closeTime: string | null;
}

export interface EngineHoliday {
  dateStr: string;
  name: string;
  isClosed: boolean;
  openTime: string | null;
  closeTime: string | null;
}

export interface EngineClosureRange {
  startDateStr: string;
  endDateStr: string;
  reason: string;
}

export interface EngineBlockedPeriod {
  id: string;
  scope: BlockScope;
  staffId: string | null;
  serviceId: string | null;
  startAt: Date;
  endAt: Date;
  recurrence: Recurrence;
  recurrenceEndDateStr: string | null;
  capacityOverride: number | null; // null = full block (0 capacity), number = reduced capacity
  reason: string;
}

export interface EngineTimeOff {
  staffId: string;
  startAt: Date;
  endAt: Date;
}

export interface EngineCapacityRule {
  maxConcurrentStore: number;
  maxConcurrentPerSlot: number;
  maxBookingsPerDay: number;
  maxPerStaffPerDay: number;
}

export interface EngineBookingWindow {
  openFromDateStr: string | null;
  openUntilDateStr: string | null;
  rollingMaxAdvanceDays: number;
  maxAdvanceHours?: number | null;
}

export interface EngineServiceInput {
  id: string;
  durationMinutes: number;
  bufferMinutes: number;
  maxConcurrent: number;
  allowedDaysOfWeek: number[];
  openFromDateStr: string | null;
  openUntilDateStr: string | null;
}

export interface EngineStaffInput {
  id: string;
  name: string;
  qualifiedServiceIds: string[];
}

export interface EngineExistingBooking {
  id: string;
  staffId: string | null;
  startTime: Date;
  endTime: Date;
  serviceIds: string[];
  bufferMinutes: number;
}

export interface AvailabilityPolicy {
  timezone: string;
  slotIntervalMinutes: number;
  minNoticeHours: number;
  sameDayCutoffMinutes: number;
}

export interface AvailabilityInput {
  dateStr: string; // "YYYY-MM-DD" in salon timezone
  now: Date;
  services: EngineServiceInput[];
  selectedStaffId: string | null; // null = "Any available"
  staffList: EngineStaffInput[];
  workingHours: EngineWorkingHours[];
  specialHours: EngineSpecialHours[];
  holidays: EngineHoliday[];
  closures: EngineClosureRange[];
  blockedPeriods: EngineBlockedPeriod[];
  timeOffs: EngineTimeOff[];
  capacity: EngineCapacityRule;
  bookingWindow: EngineBookingWindow;
  existingBookings: EngineExistingBooking[];
  policy: AvailabilityPolicy;
  occupiedSlots?: number;
  blockSundays?: boolean;
  storeStatusMode:
    | "OPEN"
    | "BUSY"
    | "FULL"
    | "BOOKING_PAUSED"
    | "CLOSED_NOW"
    | "CLOSED_TODAY"
    | "CLOSED_RANGE";
}

export interface AvailableSlot {
  startTimeIso: string;
  endTimeIso: string;
  label: string; // e.g. "10:00 AM"
  staffId: string;
  staffName: string;
}

export interface DayAvailabilityResult {
  dateStr: string;
  available: boolean;
  disabledReason: string | null;
  slots: AvailableSlot[];
}

function parseHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function zonedDateTime(dateStr: string, minutesFromMidnight: number, tz: string): Date {
  const hh = Math.floor(minutesFromMidnight / 60)
    .toString()
    .padStart(2, "0");
  const mm = (minutesFromMidnight % 60).toString().padStart(2, "0");
  return fromZonedTime(`${dateStr}T${hh}:${mm}:00`, tz);
}

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function getDayOfWeekFromDateStr(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function blockAppliesToInterval(
  block: EngineBlockedPeriod,
  slotStart: Date,
  slotEnd: Date,
  dateStr: string,
  tz: string
): boolean {
  if (block.recurrence === "NONE") {
    return overlaps(block.startAt, block.endAt, slotStart, slotEnd);
  }

  // WEEKLY recurrence: match day-of-week in salon timezone
  if (block.recurrenceEndDateStr && dateStr > block.recurrenceEndDateStr) {
    return false;
  }
  const blockStartDateStr = formatInTimeZone(block.startAt, tz, "yyyy-MM-dd");
  if (dateStr < blockStartDateStr) {
    return false;
  }
  if (getDayOfWeekFromDateStr(blockStartDateStr) !== getDayOfWeekFromDateStr(dateStr)) {
    return false;
  }

  const startMin = parseHHMM(formatInTimeZone(block.startAt, tz, "HH:mm"));
  const endMin = parseHHMM(formatInTimeZone(block.endAt, tz, "HH:mm"));
  const occStart = zonedDateTime(dateStr, startMin, tz);
  const occEnd = zonedDateTime(dateStr, endMin, tz);
  return overlaps(occStart, occEnd, slotStart, slotEnd);
}

export function computeDayAvailability(input: AvailabilityInput): DayAvailabilityResult {
  const { dateStr, now, services, policy, storeStatusMode } = input;
  const tz = policy.timezone;
  const todayStr = formatInTimeZone(now, tz, "yyyy-MM-dd");

  if (services.length === 0) {
    return { dateStr, available: false, disabledReason: "Select a service first", slots: [] };
  }

  // 1. Past date check
  if (dateStr < todayStr) {
    return { dateStr, available: false, disabledReason: "Past date", slots: [] };
  }

  // 2. Store status checks
  if (storeStatusMode === "BOOKING_PAUSED" || storeStatusMode === "CLOSED_RANGE") {
    return {
      dateStr,
      available: false,
      disabledReason: "Online booking paused",
      slots: [],
    };
  }
  if (
    dateStr === todayStr &&
    (storeStatusMode === "FULL" ||
      storeStatusMode === "CLOSED_TODAY" ||
      storeStatusMode === "CLOSED_NOW")
  ) {
    return {
      dateStr,
      available: false,
      disabledReason: storeStatusMode === "FULL" ? "Fully booked" : "Closed",
      slots: [],
    };
  }

  // 3. Booking window checks
  const maxDateStr = addDaysToDateStr(todayStr, input.bookingWindow.rollingMaxAdvanceDays);
  if (dateStr > maxDateStr) {
    return {
      dateStr,
      available: false,
      disabledReason:
        input.bookingWindow.rollingMaxAdvanceDays <= 2
          ? `Bookings are open for the next ${input.bookingWindow.rollingMaxAdvanceDays} days only`
          : "Not open for booking yet",
      slots: [],
    };
  }
  const maxAdvanceHours = input.bookingWindow.maxAdvanceHours ?? null;
  const maxAllowedTime = maxAdvanceHours
    ? new Date(now.getTime() + maxAdvanceHours * 60 * 60 * 1000)
    : null;
  if (maxAdvanceHours && dateStr > addDaysToDateStr(todayStr, 1)) {
    return {
      dateStr,
      available: false,
      disabledReason: "Bookings open within the next 24 hours only",
      slots: [],
    };
  }
  if (input.bookingWindow.openFromDateStr && dateStr < input.bookingWindow.openFromDateStr) {
    return {
      dateStr,
      available: false,
      disabledReason: "Not open for booking yet",
      slots: [],
    };
  }
  if (input.bookingWindow.openUntilDateStr && dateStr > input.bookingWindow.openUntilDateStr) {
    return {
      dateStr,
      available: false,
      disabledReason: "Not open for booking yet",
      slots: [],
    };
  }

  const dayOfWeek = getDayOfWeekFromDateStr(dateStr);

  if (input.blockSundays && dayOfWeek === 0) {
    return {
      dateStr,
      available: false,
      disabledReason: "Closed on Sundays",
      slots: [],
    };
  }

  // Per-service window & allowed days check
  for (const srv of services) {
    if (!srv.allowedDaysOfWeek.includes(dayOfWeek)) {
      return {
        dateStr,
        available: false,
        disabledReason: "Service not offered on this day",
        slots: [],
      };
    }
    if (srv.openFromDateStr && dateStr < srv.openFromDateStr) {
      return { dateStr, available: false, disabledReason: "Not open for booking yet", slots: [] };
    }
    if (srv.openUntilDateStr && dateStr > srv.openUntilDateStr) {
      return { dateStr, available: false, disabledReason: "Not open for booking yet", slots: [] };
    }
  }

  // 4. Closure range & Holiday checks
  if (
    input.closures.some(
      (c) => dateStr >= c.startDateStr && dateStr <= c.endDateStr
    )
  ) {
    return { dateStr, available: false, disabledReason: "Closed", slots: [] };
  }

  const holiday = input.holidays.find((h) => h.dateStr === dateStr);
  if (holiday && holiday.isClosed) {
    return { dateStr, available: false, disabledReason: "Closed", slots: [] };
  }

  // 5. Store daily booking cap
  if (input.existingBookings.length >= input.capacity.maxBookingsPerDay) {
    return { dateStr, available: false, disabledReason: "Fully booked", slots: [] };
  }

  // 6. Determine store open/close window for the day
  const storeSpecial = input.specialHours.find(
    (s) => s.scope === "STORE" && s.dateStr === dateStr
  );
  const storeWeekly = input.workingHours.find(
    (w) => w.scope === "STORE" && w.dayOfWeek === dayOfWeek
  );

  let storeIsOpen = storeSpecial ? storeSpecial.isOpen : storeWeekly?.isOpen ?? false;
  let storeOpenStr = storeSpecial ? storeSpecial.openTime : storeWeekly?.openTime ?? null;
  let storeCloseStr = storeSpecial ? storeSpecial.closeTime : storeWeekly?.closeTime ?? null;

  if (holiday && !holiday.isClosed && holiday.openTime && holiday.closeTime) {
    storeIsOpen = true;
    storeOpenStr = holiday.openTime;
    storeCloseStr = holiday.closeTime;
  }

  if (!storeIsOpen || !storeOpenStr || !storeCloseStr) {
    return { dateStr, available: false, disabledReason: "Closed", slots: [] };
  }

  const storeOpenMin = parseHHMM(storeOpenStr);
  const storeCloseMin = parseHHMM(storeCloseStr);

  // 7. Qualified staff
  const requiredServiceIds = services.map((s) => s.id);
  const candidateStaff = input.staffList.filter((st) => {
    if (input.selectedStaffId && st.id !== input.selectedStaffId) return false;
    return requiredServiceIds.every((id) => st.qualifiedServiceIds.includes(id));
  });

  if (candidateStaff.length === 0) {
    return {
      dateStr,
      available: false,
      disabledReason: "No specialist available for these services",
      slots: [],
    };
  }

  const totalDurationMinutes = services.reduce((sum, s) => sum + s.durationMinutes, 0);
  const maxBufferMinutes = services.reduce((max, s) => Math.max(max, s.bufferMinutes), 0);

  const minNoticeMs = policy.minNoticeHours * 60 * 60 * 1000;
  const earliestAllowed = new Date(now.getTime() + minNoticeMs);
  const storeCloseDate = zonedDateTime(dateStr, storeCloseMin, tz);
  const sameDayCutoffDate =
    dateStr === todayStr
      ? new Date(storeCloseDate.getTime() - policy.sameDayCutoffMinutes * 60 * 1000)
      : null;

  const slots: AvailableSlot[] = [];

  for (
    let startMin = storeOpenMin;
    startMin + totalDurationMinutes <= storeCloseMin;
    startMin += policy.slotIntervalMinutes
  ) {
    const slotStart = zonedDateTime(dateStr, startMin, tz);
    const slotEnd = new Date(slotStart.getTime() + totalDurationMinutes * 60 * 1000);
    const slotEffectiveEnd = new Date(
      slotEnd.getTime() + maxBufferMinutes * 60 * 1000
    );

    if (slotStart < earliestAllowed) continue;
    if (maxAllowedTime && slotStart > maxAllowedTime) continue;
    if (sameDayCutoffDate && slotStart > sameDayCutoffDate) continue;

    // Check store-level blocks & capacity overrides
    let effectiveStoreCap = Math.min(
      input.capacity.maxConcurrentStore,
      input.capacity.maxConcurrentPerSlot
    );
    if (dateStr === todayStr && (input.occupiedSlots ?? 0) > 0) {
      effectiveStoreCap = Math.max(0, effectiveStoreCap - (input.occupiedSlots ?? 0));
    }
    let storeBlocked = false;

    for (const block of input.blockedPeriods) {
      if (block.scope === "STORE") {
        if (blockAppliesToInterval(block, slotStart, slotEffectiveEnd, dateStr, tz)) {
          if (block.capacityOverride === null) {
            storeBlocked = true;
            break;
          } else {
            effectiveStoreCap = Math.min(effectiveStoreCap, block.capacityOverride);
          }
        }
      } else if (block.scope === "SERVICE" && block.serviceId) {
        if (
          requiredServiceIds.includes(block.serviceId) &&
          blockAppliesToInterval(block, slotStart, slotEffectiveEnd, dateStr, tz)
        ) {
          if (block.capacityOverride === null) {
            storeBlocked = true;
            break;
          } else {
            effectiveStoreCap = Math.min(effectiveStoreCap, block.capacityOverride);
          }
        }
      }
    }

    if (storeBlocked || effectiveStoreCap <= 0) continue;

    // Count overlapping bookings across the store
    const overlappingStoreBookings = input.existingBookings.filter((b) => {
      const bEffEnd = new Date(b.endTime.getTime() + b.bufferMinutes * 60 * 1000);
      return overlaps(b.startTime, bEffEnd, slotStart, slotEffectiveEnd);
    });

    if (overlappingStoreBookings.length >= effectiveStoreCap) continue;

    // Check per-service concurrency (e.g., lash beds = 2)
    let serviceCapExceeded = false;
    for (const srv of services) {
      const sameServiceCount = overlappingStoreBookings.filter((b) =>
        b.serviceIds.includes(srv.id)
      ).length;
      if (sameServiceCount >= srv.maxConcurrent) {
        serviceCapExceeded = true;
        break;
      }
    }
    if (serviceCapExceeded) continue;

    // Find an available qualified staff member for this slot
    let chosenStaff: EngineStaffInput | null = null;
    for (const st of candidateStaff) {
      const staffBookingsToday = input.existingBookings.filter(
        (b) => b.staffId === st.id
      );
      if (staffBookingsToday.length >= input.capacity.maxPerStaffPerDay) continue;

      const staffSpecial = input.specialHours.find(
        (s) => s.scope === "STAFF" && s.staffId === st.id && s.dateStr === dateStr
      );
      const staffWeekly = input.workingHours.find(
        (w) => w.scope === "STAFF" && w.staffId === st.id && w.dayOfWeek === dayOfWeek
      );

      const stIsOpen = staffSpecial
        ? staffSpecial.isOpen
        : staffWeekly
          ? staffWeekly.isOpen
          : true;
      if (!stIsOpen) continue;

      const stOpenMin = Math.max(
        storeOpenMin,
        staffSpecial?.openTime
          ? parseHHMM(staffSpecial.openTime)
          : staffWeekly?.openTime
            ? parseHHMM(staffWeekly.openTime)
            : storeOpenMin
      );
      const stCloseMin = Math.min(
        storeCloseMin,
        staffSpecial?.closeTime
          ? parseHHMM(staffSpecial.closeTime)
          : staffWeekly?.closeTime
            ? parseHHMM(staffWeekly.closeTime)
            : storeCloseMin
      );

      if (startMin < stOpenMin || startMin + totalDurationMinutes > stCloseMin) {
        continue;
      }

      // Break check
      if (staffWeekly?.breakStart && staffWeekly?.breakEnd) {
        const bStart = zonedDateTime(dateStr, parseHHMM(staffWeekly.breakStart), tz);
        const bEnd = zonedDateTime(dateStr, parseHHMM(staffWeekly.breakEnd), tz);
        if (overlaps(bStart, bEnd, slotStart, slotEnd)) continue;
      }

      // Time-off check
      const hasTimeOff = input.timeOffs.some(
        (t) => t.staffId === st.id && overlaps(t.startAt, t.endAt, slotStart, slotEffectiveEnd)
      );
      if (hasTimeOff) continue;

      // Staff-level blocked period check
      const staffBlocked = input.blockedPeriods.some(
        (b) =>
          b.scope === "STAFF" &&
          b.staffId === st.id &&
          b.capacityOverride === null &&
          blockAppliesToInterval(b, slotStart, slotEffectiveEnd, dateStr, tz)
      );
      if (staffBlocked) continue;

      // Staff overlap check
      const staffBusy = overlappingStoreBookings.some((b) => b.staffId === st.id);
      if (staffBusy) continue;

      chosenStaff = st;
      break;
    }

    if (chosenStaff) {
      slots.push({
        startTimeIso: slotStart.toISOString(),
        endTimeIso: slotEnd.toISOString(),
        label: formatInTimeZone(slotStart, tz, "h:mm a"),
        staffId: chosenStaff.id,
        staffName: chosenStaff.name,
      });
    }
  }

  return {
    dateStr,
    available: slots.length > 0,
    disabledReason: slots.length > 0 ? null : "Fully booked",
    slots,
  };
}
