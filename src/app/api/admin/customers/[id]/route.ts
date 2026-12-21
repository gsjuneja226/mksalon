import { NextRequest, NextResponse } from "next/server";
import { BookingStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { isSameOriginRequest, requireAdminSession } from "@/lib/auth/admin-auth";
import { recordAuditLog } from "@/lib/db/audit";

const updateNotesSchema = z.object({
  notes: z.string().max(1500),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      bookings: {
        include: { items: { select: { serviceNameSnapshot: true } } },
        orderBy: { startTime: "desc" },
        take: 30,
      },
    },
  });

  if (!customer) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  const completedCount = customer.bookings.filter(
    (b) => b.status === BookingStatus.COMPLETED
  ).length;
  const noShowCount = customer.bookings.filter(
    (b) => b.status === BookingStatus.NO_SHOW
  ).length;
  const totalSpentCents = customer.bookings
    .filter(
      (b) =>
        b.status === BookingStatus.COMPLETED || b.status === BookingStatus.CONFIRMED
    )
    .reduce((sum, b) => sum + b.totalPriceCents, 0);

  return NextResponse.json({
    customer: {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      notes: customer.notes || "",
      strikes: customer.strikes,
      blocked: customer.blocked,
    },
    stats: {
      totalVisits: customer.bookings.length,
      completedCount,
      noShowCount,
      totalSpentCents,
    },
    bookings: customer.bookings.map((b) => ({
      id: b.id,
      reference: b.reference,
      status: b.status,
      startTimeIso: b.startTime.toISOString(),
      endTimeIso: b.endTime.toISOString(),
      totalDurationMinutes: b.totalDurationMinutes,
      totalPriceCents: b.totalPriceCents,
      servicesLabel: b.items.map((i) => i.serviceNameSnapshot).join(" + "),
    })),
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json();
  const parsed = updateNotesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid notes." }, { status: 400 });
  }

  const updated = await prisma.customer.update({
    where: { id },
    data: { notes: parsed.data.notes.trim() || null },
    select: { id: true, notes: true },
  });

  await recordAuditLog({
    actorUserId: admin.id,
    actorEmail: admin.email,
    action: "CUSTOMER_NOTES_UPDATED",
    entityType: "Customer",
    entityId: id,
  });

  return NextResponse.json({ ok: true, notes: updated.notes || "" });
}
