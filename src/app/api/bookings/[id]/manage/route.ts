import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { BookingStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getCurrentCustomer } from "@/lib/auth/customer-session";

const manageActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CANCEL"),
    token: z.string().optional(),
  }),
  z.object({
    action: z.literal("RESCHEDULE"),
    startTimeIso: z.string().datetime(),
    token: z.string().optional(),
  }),
  z.object({
    action: z.literal("ACCEPT_PROPOSAL"),
    token: z.string().optional(),
  }),
]);

async function authorizeBookingAccess(bookingId: string, token?: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { customer: true, staff: true, items: true },
  });
  if (!booking) return null;

  if (token && booking.manageTokenHash) {
    const hash = crypto.createHash("sha256").update(token).digest("hex");
    if (hash === booking.manageTokenHash) return booking;
  }

  const customer = await getCurrentCustomer();
  if (customer && customer.id === booking.customerId) {
    return booking;
  }

  return null;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const parsed = manageActionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  if (parsed.data.action === "CANCEL" || parsed.data.action === "RESCHEDULE") {
    return NextResponse.json(
      { error: "Online rescheduling and cancellation are disabled. Please call the salon." },
      { status: 403 }
    );
  }

  const booking = await authorizeBookingAccess(id, parsed.data.token);
  if (!booking) {
    return NextResponse.json({ error: "Unauthorized or booking not found" }, { status: 403 });
  }

  if (parsed.data.action === "ACCEPT_PROPOSAL") {
    if (
      booking.status !== BookingStatus.RESCHEDULE_PROPOSED ||
      !booking.proposedStartTime ||
      !booking.proposedEndTime
    ) {
      return NextResponse.json({ error: "No proposed time to accept" }, { status: 400 });
    }

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        startTime: booking.proposedStartTime,
        endTime: booking.proposedEndTime,
        proposedStartTime: null,
        proposedEndTime: null,
        status: BookingStatus.CONFIRMED,
      },
    });

    return NextResponse.json({ ok: true, booking: updated });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
