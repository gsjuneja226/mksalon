import { BookingStatus } from "@prisma/client";

export const ACTIVE_BOOKING_STATUSES: BookingStatus[] = [
  BookingStatus.CONFIRMED,
  BookingStatus.PENDING_APPROVAL,
  BookingStatus.RESCHEDULE_PROPOSED,
];

/**
 * Standard half-open interval overlap check: [aStart, aEnd) vs [bStart, bEnd).
 */
export function intervalsOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function getBookingBufferMinutes(
  items: { bufferMinutesSnapshot: number }[]
): number {
  return items.reduce((max, i) => Math.max(max, i.bufferMinutesSnapshot), 0);
}

export function getEffectiveEndTime(endTime: Date, bufferMinutes: number): Date {
  return new Date(endTime.getTime() + bufferMinutes * 60 * 1000);
}

/**
 * Lookback window used when querying candidate bookings so appointments that
 * started earlier but still hold a buffer interval into `startTime` are caught.
 */
export const OVERLAP_LOOKBACK_MS = 2 * 60 * 60 * 1000;
