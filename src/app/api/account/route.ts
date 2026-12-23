import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  getCurrentCustomer,
  revokeCurrentCustomerSession,
} from "@/lib/auth/customer-session";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
});

export async function GET() {
  const customer = await getCurrentCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const bookings = await prisma.booking.findMany({
    where: { customerId: customer.id },
    include: {
      staff: { select: { id: true, name: true } },
      items: true,
    },
    orderBy: { startTime: "desc" },
  });

  return NextResponse.json({
    customer: {
      id: customer.id,
      email: customer.email,
      name: customer.name,
      phone: customer.phone,
      verifiedEmail: customer.verifiedEmail,
      strikes: customer.strikes,
      blocked: customer.blocked,
      createdAt: customer.createdAt,
    },
    bookings,
  });
}

export async function PATCH(req: NextRequest) {
  const customer = await getCurrentCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile details" },
      { status: 400 }
    );
  }

  const updated = await prisma.customer.update({
    where: { id: customer.id },
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone || null,
    },
  });

  return NextResponse.json({
    ok: true,
    customer: {
      id: updated.id,
      email: updated.email,
      name: updated.name,
      phone: updated.phone,
    },
  });
}

/**
 * CCPA "Delete my data" request: anonymizes personal identifiers and revokes sessions.
 */
export async function DELETE() {
  const customer = await getCurrentCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.customerSession.deleteMany({ where: { customerId: customer.id } });
    await tx.bookingDraft.deleteMany({ where: { customerId: customer.id } });
    await tx.customer.update({
      where: { id: customer.id },
      data: {
        name: "Deleted Customer",
        phone: null,
        email: `deleted-${customer.id}@anonymized.local`,
        notes: null,
        deletedAt: new Date(),
      },
    });
  });

  await revokeCurrentCustomerSession();
  return NextResponse.json({ ok: true });
}
