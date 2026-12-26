import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { BookingSource, BookingStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { isSameOriginRequest, requireAdminSession } from "@/lib/auth/admin-auth";
import { recordAuditLog } from "@/lib/db/audit";
import { generateBookingReference } from "@/lib/security/random";
import {
  ACTIVE_BOOKING_STATUSES,
  OVERLAP_LOOKBACK_MS,
  getBookingBufferMinutes,
  getEffectiveEndTime,
  intervalsOverlap,
} from "@/lib/availability/overlap";

const manualBookingSchema = z.object({
  customerEmail: z.string().trim().email(),
  customerName: z.string().trim().min(2),
  customerPhone: z.string().trim().optional(),
  serviceIds: z.array(z.string().min(1)).min(1),
  staffId: z.string().optional().nullable(),
  startTimeIso: z.string().datetime(),
  source: z.enum(["PHONE", "WALK_IN"]).default("PHONE"),
  notes: z.string().max(600).optional(),
});

export async function GET(req: NextRequest) {
  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const statusFilter = searchParams.get("status") as BookingStatus | null;
  const search = searchParams.get("q")?.trim() || "";
  const format = searchParams.get("format");
  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);
  const pageSize = 50;

  const where = {
    ...(admin.role === "STAFF" && admin.staffId ? { staffId: admin.staffId } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(search
      ? {
          OR: [
            { reference: { contains: search, mode: "insensitive" as const } },
            { customer: { name: { contains: search, mode: "insensitive" as const } } },
            { customer: { email: { contains: search, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };

  const bookings = await prisma.booking.findMany({
    where,
    include: {
      customer: { select: { id: true, name: true, email: true, phone: true } },
      staff: { select: { id: true, name: true, accentTint: true } },
      items: true,
    },
    orderBy: { startTime: "desc" },
    take: format === "csv" ? 200 : pageSize,
    ...(format === "csv" ? {} : { skip: (page - 1) * pageSize }),
  });

  if (format === "csv") {
    const header = [
      "Reference",
      "Status",
      "Source",
      "StartTimeUTC",
      "Customer",
      "Email",
      "Staff",
      "Services",
      "PriceUSD",
    ].join(",");
    const rows = bookings.map((b) =>
      [
        b.reference,
        b.status,
        b.source,
        b.startTime.toISOString(),
        `"${b.customer.name.replace(/"/g, '""')}"`,
        b.customer.email,
        `"${(b.staff?.name || "Unassigned").replace(/"/g, '""')}"`,
        `"${b.items.map((i) => i.serviceNameSnapshot).join(" + ").replace(/"/g, '""')}"`,
        (b.totalPriceCents / 100).toFixed(2),
      ].join(",")
    );
    return new NextResponse([header, ...rows].join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="mk-bookings-export.csv"`,
      },
    });
  }

  return NextResponse.json({ bookings });
}

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = manualBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid manual booking" },
        { status: 400 }
      );
    }

    const email = parsed.data.customerEmail.toLowerCase();
    const customer = await prisma.customer.upsert({
      where: { email },
      update: {
        name: parsed.data.customerName,
        phone: parsed.data.customerPhone || undefined,
      },
      create: {
        email,
        name: parsed.data.customerName,
        phone: parsed.data.customerPhone || null,
        verifiedEmail: false,
      },
    });

    const services = await prisma.service.findMany({
      where: { id: { in: parsed.data.serviceIds } },
    });
    if (services.length === 0) {
      return NextResponse.json({ error: "No valid services selected" }, { status: 400 });
    }

    const startTime = new Date(parsed.data.startTimeIso);
    const totalDurationMinutes = services.reduce((s, x) => s + x.durationMinutes, 0);
    const maxBufferMinutes = services.reduce((max, x) => Math.max(max, x.bufferMinutes), 0);
    const totalPriceCents = services.reduce((s, x) => s + x.priceCents, 0);
    const endTime = new Date(startTime.getTime() + totalDurationMinutes * 60 * 1000);
    const slotEffectiveEnd = getEffectiveEndTime(endTime, maxBufferMinutes);

    const [activeStaff, capacityRule] = await Promise.all([
      prisma.staff.findMany({
        where: { active: true },
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true },
      }),
      prisma.capacityRule.findFirst({
        where: { active: true },
        select: { maxConcurrentStore: true, maxConcurrentPerSlot: true },
      }),
    ]);
    const maxConcurrent = Math.min(
      capacityRule?.maxConcurrentStore ?? 4,
      capacityRule?.maxConcurrentPerSlot ?? 4
    );

    const requestedStaffId = parsed.data.staffId || null;

    let booking = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        booking = await prisma.$transaction(async (tx) => {
          const lookbackStart = new Date(startTime.getTime() - OVERLAP_LOOKBACK_MS);
          const candidates = await tx.booking.findMany({
            where: {
              status: { in: ACTIVE_BOOKING_STATUSES },
              startTime: { lt: slotEffectiveEnd },
              endTime: { gt: lookbackStart },
            },
            select: {
              staffId: true,
              startTime: true,
              endTime: true,
              items: { select: { bufferMinutesSnapshot: true } },
            },
          });

          const overlapping = candidates.filter((b) =>
            intervalsOverlap(
              b.startTime,
              getEffectiveEndTime(b.endTime, getBookingBufferMinutes(b.items)),
              startTime,
              slotEffectiveEnd
            )
          );

          if (overlapping.length >= maxConcurrent) {
            throw new Error("OVERLAP_CAPACITY");
          }

          let resolvedStaffId = requestedStaffId;
          if (resolvedStaffId) {
            if (overlapping.some((b) => b.staffId === resolvedStaffId)) {
              throw new Error("OVERLAP_STAFF");
            }
          } else {
            const freeStaff = activeStaff.find(
              (st) => !overlapping.some((b) => b.staffId === st.id)
            );
            if (!freeStaff && activeStaff.length > 0) {
              throw new Error("OVERLAP_ALL_STAFF");
            }
            resolvedStaffId = freeStaff?.id || null;
          }

          return tx.booking.create({
            data: {
              reference: generateBookingReference(),
              customerId: customer.id,
              staffId: resolvedStaffId,
              status: BookingStatus.CONFIRMED,
              source:
                parsed.data.source === "WALK_IN"
                  ? BookingSource.WALK_IN
                  : BookingSource.PHONE,
              startTime,
              endTime,
              totalDurationMinutes,
              totalPriceCents,
              notes: parsed.data.notes || null,
              items: {
                create: services.map((s) => ({
                  serviceId: s.id,
                  staffId: resolvedStaffId,
                  serviceNameSnapshot: s.name,
                  durationMinutesSnapshot: s.durationMinutes,
                  bufferMinutesSnapshot: s.bufferMinutes,
                  priceCentsSnapshot: s.priceCents,
                })),
              },
            },
            include: { customer: true, staff: true, items: true },
          });
        });
        break;
      } catch (txErr) {
        const isRefCollision =
          txErr instanceof Prisma.PrismaClientKnownRequestError &&
          txErr.code === "P2002" &&
          Array.isArray(txErr.meta?.target) &&
          txErr.meta.target.includes("reference");
        if (isRefCollision && attempt < 2) continue;
        throw txErr;
      }
    }

    if (!booking) {
      return NextResponse.json(
        { error: "Could not create booking right now. Please try again." },
        { status: 500 }
      );
    }

    await recordAuditLog({
      actorUserId: admin.id,
      actorEmail: admin.email,
      action: "MANUAL_BOOKING_CREATED",
      entityType: "Booking",
      entityId: booking.id,
      after: { reference: booking.reference, status: booking.status, source: booking.source },
    });

    revalidatePath("/");
    revalidatePath("/book");
    revalidatePath("/admin");
    revalidatePath("/admin/appointments");

    return NextResponse.json({ ok: true, booking });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "OVERLAP_CAPACITY") {
        return NextResponse.json(
          { error: "Salon is at full capacity for that overlapping time slot." },
          { status: 409 }
        );
      }
      if (err.message === "OVERLAP_STAFF" || err.message === "OVERLAP_ALL_STAFF") {
        return NextResponse.json(
          { error: "That time overlaps an existing appointment (including buffer time)." },
          { status: 409 }
        );
      }
    }
    console.error("Manual booking error:", err);
    return NextResponse.json(
      { error: "Unable to create booking right now. Please try again." },
      { status: 500 }
    );
  }
}
