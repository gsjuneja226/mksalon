import { NextRequest, NextResponse } from "next/server";
import { ApprovalMode, BookingStatus, ScheduleScope } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireAdminSession } from "@/lib/auth/admin-auth";
import { recordAuditLog } from "@/lib/db/audit";

const catalogActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("UPDATE_SERVICE"),
    id: z.string().min(1),
    name: z.string().min(2),
    durationMinutes: z.number().int().min(5).max(360),
    bufferMinutes: z.number().int().min(0).max(60),
    priceCents: z.number().int().min(0),
    maxConcurrent: z.number().int().min(1).max(10),
    active: z.boolean(),
    approvalMode: z.nativeEnum(ApprovalMode),
  }),
  z.object({
    action: z.literal("CREATE_SERVICE"),
    categoryId: z.string().min(1),
    name: z.string().min(2),
    shortDescription: z.string().min(5),
    durationMinutes: z.number().int().min(5).max(360),
    priceCents: z.number().int().min(0),
  }),
  z.object({
    action: z.literal("MARK_SICK_TODAY"),
    staffId: z.string().min(1),
  }),
]);

export async function POST(req: NextRequest) {
  const admin = await requireAdminSession();
  if (!admin || admin.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = catalogActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid catalog request" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (data.action === "UPDATE_SERVICE") {
    const updated = await prisma.service.update({
      where: { id: data.id },
      data: {
        name: data.name,
        durationMinutes: data.durationMinutes,
        bufferMinutes: data.bufferMinutes,
        priceCents: data.priceCents,
        maxConcurrent: data.maxConcurrent,
        active: data.active,
        approvalMode: data.approvalMode,
      },
    });
    await recordAuditLog({
      actorUserId: admin.id,
      actorEmail: admin.email,
      action: "SERVICE_UPDATED",
      entityType: "Service",
      entityId: updated.id,
      after: updated,
    });
    return NextResponse.json({ ok: true, service: updated });
  }

  if (data.action === "CREATE_SERVICE") {
    const slug = data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const created = await prisma.service.create({
      data: {
        slug: `${slug}-${Date.now().toString().slice(-4)}`,
        categoryId: data.categoryId,
        name: data.name,
        shortDescription: data.shortDescription,
        description: data.shortDescription,
        durationMinutes: data.durationMinutes,
        priceCents: data.priceCents,
        isDemoPrice: false,
      },
    });
    return NextResponse.json({ ok: true, service: created });
  }

  if (data.action === "MARK_SICK_TODAY") {
    const now = new Date();
    const endOfDay = new Date(now);
    endOfDay.setUTCHours(23, 59, 59, 999);

    await prisma.blockedPeriod.create({
      data: {
        scope: ScheduleScope.STAFF,
        staffId: data.staffId,
        startAt: now,
        endAt: endOfDay,
        reason: "Staff sick today",
        createdByUserId: admin.id,
      },
    });

    const affected = await prisma.booking.findMany({
      where: {
        staffId: data.staffId,
        startTime: { gte: now, lte: endOfDay },
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.PENDING_APPROVAL] },
      },
      include: { customer: true },
    });

    await recordAuditLog({
      actorUserId: admin.id,
      actorEmail: admin.email,
      action: "STAFF_MARKED_SICK_TODAY",
      entityType: "Staff",
      entityId: data.staffId,
      after: { affectedBookingIds: affected.map((a) => a.id) },
    });

    return NextResponse.json({ ok: true, affectedCount: affected.length });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
