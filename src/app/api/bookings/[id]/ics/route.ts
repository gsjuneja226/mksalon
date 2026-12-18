import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { generateBookingIcs } from "@/lib/email/ics";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      staff: { select: { name: true } },
      items: { select: { serviceNameSnapshot: true } },
    },
  });

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const ics = generateBookingIcs({
    bookingId: booking.id,
    reference: booking.reference,
    serviceSummary: booking.items.map((i) => i.serviceNameSnapshot).join(" + "),
    staffName: booking.staff?.name || null,
    startTime: booking.startTime,
    endTime: booking.endTime,
  });

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${booking.reference}.ics"`,
    },
  });
}
