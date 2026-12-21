import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { BookingStatus, RecurrenceType, ScheduleScope } from "@prisma/client";
import { fromZonedTime } from "date-fns-tz";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireAdminSession } from "@/lib/auth/admin-auth";
import { recordAuditLog } from "@/lib/db/audit";
import { SALON_CONFIG } from "@/lib/config/salon";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CREATE_BLOCK"),
    scope: z.nativeEnum(ScheduleScope),
    staffId: z.string().nullable().optional(),
    serviceId: z.string().nullable().optional(),
    startAtIso: z.string().datetime(),
    endAtIso: z.string().datetime(),
    recurrence: z.nativeEnum(RecurrenceType).default(RecurrenceType.NONE),
    capacityOverride: z.number().int().min(0).max(10).nullable().optional(),
    reason: z.string().min(2).max(200),
    publicMessage: z.string().max(200).optional(),
  }),
  z.object({
    action: z.literal("DELETE_BLOCK"),
    id: z.string().min(1),
  }),
  z.object({
    action: z.literal("UPSERT_SPECIAL_HOURS"),
    dateStr: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    isOpen: z.boolean(),
    openTime: z.string().nullable().optional(),
    closeTime: z.string().nullable().optional(),
    reason: z.string().max(160).optional(),
  }),
  z.object({
    action: z.literal("UPDATE_CAPACITY"),
    maxConcurrentStore: z.number().int().min(1).max(20),
    maxConcurrentPerSlot: z.number().int().min(1).max(20),
    maxBookingsPerDay: z.number().int().min(1).max(200),
    maxPerStaffPerDay: z.number().int().min(1).max(50),
  }),
  z.object({
    action: z.literal("UPDATE_WINDOW"),
    openFromDateStr: z.string().nullable().optional(),
    openUntilDateStr: z.string().nullable().optional(),
    rollingMaxAdvanceDays: z.number().int().min(1).max(365),
  }),
  z.object({
    action: z.literal("DECLARE_HOLIDAY"),
    dateStr: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    name: z.string().min(2).max(120).default("Closed for Holiday"),
  }),
]);

export async function POST(req: NextRequest) {
  const admin = await requireAdminSession();
  if (!admin || admin.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payload" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (data.action === "CREATE_BLOCK") {
    const block = await prisma.blockedPeriod.create({
      data: {
        scope: data.scope,
        staffId: data.staffId || null,
        serviceId: data.serviceId || null,
        startAt: new Date(data.startAtIso),
        endAt: new Date(data.endAtIso),
        recurrence: data.recurrence,
        capacityOverride: data.capacityOverride ?? null,
        reason: data.reason,
        publicMessage: data.publicMessage || null,
        createdByUserId: admin.id,
      },
    });
    await recordAuditLog({
      actorUserId: admin.id,
      actorEmail: admin.email,
      action: "BLOCK_CREATED",
      entityType: "BlockedPeriod",
      entityId: block.id,
      after: block,
    });
    return NextResponse.json({ ok: true, block });
  }

  if (data.action === "DELETE_BLOCK") {
    await prisma.blockedPeriod.delete({ where: { id: data.id } });
    await recordAuditLog({
      actorUserId: admin.id,
      actorEmail: admin.email,
      action: "BLOCK_DELETED",
      entityType: "BlockedPeriod",
      entityId: data.id,
    });
    return NextResponse.json({ ok: true });
  }

  if (data.action === "UPSERT_SPECIAL_HOURS") {
    const special = await prisma.specialHours.create({
      data: {
        date: new Date(`${data.dateStr}T00:00:00.000Z`),
        scope: ScheduleScope.STORE,
        isOpen: data.isOpen,
        openTime: data.openTime || null,
        closeTime: data.closeTime || null,
        reason: data.reason || null,
      },
    });
    return NextResponse.json({ ok: true, special });
  }

  if (data.action === "UPDATE_CAPACITY") {
    const existing = await prisma.capacityRule.findFirst({ where: { active: true } });
    const rule = existing
      ? await prisma.capacityRule.update({
          where: { id: existing.id },
          data: {
            maxConcurrentStore: data.maxConcurrentStore,
            maxConcurrentPerSlot: data.maxConcurrentPerSlot,
            maxBookingsPerDay: data.maxBookingsPerDay,
            maxPerStaffPerDay: data.maxPerStaffPerDay,
          },
        })
      : await prisma.capacityRule.create({
          data: {
            maxConcurrentStore: data.maxConcurrentStore,
            maxConcurrentPerSlot: data.maxConcurrentPerSlot,
            maxBookingsPerDay: data.maxBookingsPerDay,
            maxPerStaffPerDay: data.maxPerStaffPerDay,
          },
        });
    return NextResponse.json({ ok: true, rule });
  }

  if (data.action === "UPDATE_WINDOW") {
    const existing = await prisma.bookingWindow.findFirst({ where: { active: true } });
    const win = existing
      ? await prisma.bookingWindow.update({
          where: { id: existing.id },
          data: {
            openFromDate: data.openFromDateStr
              ? new Date(`${data.openFromDateStr}T00:00:00.000Z`)
              : null,
            openUntilDate: data.openUntilDateStr
              ? new Date(`${data.openUntilDateStr}T00:00:00.000Z`)
              : null,
            rollingMaxAdvanceDays: data.rollingMaxAdvanceDays,
          },
        })
      : await prisma.bookingWindow.create({
          data: {
            openFromDate: data.openFromDateStr
              ? new Date(`${data.openFromDateStr}T00:00:00.000Z`)
              : null,
            openUntilDate: data.openUntilDateStr
              ? new Date(`${data.openUntilDateStr}T00:00:00.000Z`)
              : null,
            rollingMaxAdvanceDays: data.rollingMaxAdvanceDays,
          },
        });
    return NextResponse.json({ ok: true, window: win });
  }

  if (data.action === "DECLARE_HOLIDAY") {
    const date = new Date(`${data.dateStr}T00:00:00.000Z`);
    const existing = await prisma.holiday.findFirst({ where: { date } });
    const holiday = existing
      ? await prisma.holiday.update({
          where: { id: existing.id },
          data: { name: data.name, isClosed: true, openTime: null, closeTime: null },
        })
      : await prisma.holiday.create({
          data: { date, name: data.name, isClosed: true },
        });

    const dayStartUtc = fromZonedTime(`${data.dateStr}T00:00:00`, SALON_CONFIG.timezone);
    const dayEndUtc = fromZonedTime(`${data.dateStr}T23:59:59`, SALON_CONFIG.timezone);
    const affectedBookings = await prisma.booking.findMany({
      where: {
        startTime: { gte: dayStartUtc, lte: dayEndUtc },
        status: { in: [BookingStatus.PENDING_APPROVAL, BookingStatus.CONFIRMED] },
      },
      include: { customer: { select: { name: true } } },
      orderBy: { startTime: "asc" },
    });

    await recordAuditLog({
      actorUserId: admin.id,
      actorEmail: admin.email,
      action: "DECLARE_HOLIDAY",
      entityType: "Holiday",
      entityId: holiday.id,
      after: { dateStr: data.dateStr, name: data.name },
    });

    revalidatePath("/");
    revalidatePath("/book");
    revalidatePath("/admin");

    return NextResponse.json({
      ok: true,
      holiday,
      affectedBookingsCount: affectedBookings.length,
      affectedBookings: affectedBookings.map((b) => ({
        id: b.id,
        reference: b.reference,
        customerName: b.customer.name,
        startTime: b.startTime,
      })),
    });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
