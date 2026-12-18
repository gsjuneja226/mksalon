import { SALON_CONFIG } from "@/lib/config/salon";

function formatIcsDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function generateBookingIcs(params: {
  bookingId: string;
  reference: string;
  serviceSummary: string;
  staffName: string | null;
  startTime: Date;
  endTime: Date;
}): string {
  const summary = `${params.serviceSummary} · ${SALON_CONFIG.name}`;
  const description = [
    `Booking reference: ${params.reference}`,
    params.staffName ? `Specialist: ${params.staffName}` : null,
    SALON_CONFIG.policies.paymentNote,
  ]
    .filter(Boolean)
    .join("\n");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MK Salon & Spa//Booking//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${params.bookingId}@mksalonandspa.com`,
    `DTSTAMP:${formatIcsDate(new Date())}`,
    `DTSTART:${formatIcsDate(params.startTime)}`,
    `DTEND:${formatIcsDate(params.endTime)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(SALON_CONFIG.address.full)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return lines.join("\r\n");
}
