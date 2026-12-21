import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getCurrentCustomer } from "@/lib/auth/customer-session";
import { requireAdminSession } from "@/lib/auth/admin-auth";
import { generateBookingIcs } from "@/lib/email/ics";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const token = new URL(req.url).searchParams.get("token");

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

  let authorized = false;
  if (token && booking.manageTokenHash) {
    const hash = crypto.createHash("sha256").update(token).digest("hex");
    if (hash === booking.manageTokenHash) authorized = true;
  }
  if (!authorized) {
    const customer = await getCurrentCustomer();
    if (customer && customer.id === booking.customerId) authorized = true;
  }
  if (!authorized) {
    const admin = await requireAdminSession();
    if (admin) authorized = true;
  }

  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
