import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { BookingStatus, StoreStatusMode } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireAdminSession } from "@/lib/auth/admin-auth";
import { recordAuditLog } from "@/lib/db/audit";
import { clearPublicDataCache } from "@/lib/db/public-data";
import { SALON_CONFIG } from "@/lib/config/salon";
import { buildBookingEmailHtml, sendLoggedEmail } from "@/lib/email/notifications";

const updateStatusSchema = z.object({
  mode: z.nativeEnum(StoreStatusMode),
  occupiedSlots: z.number().int().min(0).max(4).optional(),
  message: z.string().max(240).optional().nullable(),
  waitMinutes: z.number().int().min(0).max(240).optional().nullable(),
  autoRevertMinutes: z.number().int().min(5).max(1440).optional().nullable(),
  reopensAtIso: z.string().datetime().optional().nullable(),
  conflictAction: z.enum(["KEEP", "CANCEL_NOTIFY"]).optional(),
  conflictReason: z.string().max(240).optional(),
});

export async function GET() {
  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const current = await prisma.storeStatus.findFirst({
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json({ current });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (admin.role !== "OWNER") {
    return NextResponse.json({ error: "Only owners can change store status" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = updateStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid status update" },
      { status: 400 }
    );
  }

  const prev = await prisma.storeStatus.findFirst({
    orderBy: { updatedAt: "desc" },
  });

  const now = new Date();
  const autoRevertAt = parsed.data.autoRevertMinutes
    ? new Date(now.getTime() + parsed.data.autoRevertMinutes * 60 * 1000)
    : null;
  const reopensAt = parsed.data.reopensAtIso ? new Date(parsed.data.reopensAtIso) : null;

  // Detect conflicting upcoming bookings for today when setting FULL or CLOSED_*
  const isRestrictive =
    parsed.data.mode === "FULL" ||
    parsed.data.mode === "CLOSED_NOW" ||
    parsed.data.mode === "CLOSED_TODAY" ||
    parsed.data.mode === "CLOSED_RANGE";

  const endOfWindow = reopensAt ?? new Date(now.getTime() + 18 * 60 * 60 * 1000);
  const affectedBookings = isRestrictive
    ? await prisma.booking.findMany({
        where: {
          startTime: { gte: now, lte: endOfWindow },
          status: { in: [BookingStatus.CONFIRMED, BookingStatus.PENDING_APPROVAL] },
        },
        include: { customer: true, staff: true, items: true },
        orderBy: { startTime: "asc" },
      })
    : [];

  if (parsed.data.conflictAction === "CANCEL_NOTIFY" && affectedBookings.length > 0) {
    for (const bk of affectedBookings) {
      await prisma.booking.update({
        where: { id: bk.id },
        data: {
          status: BookingStatus.CANCELLED_BY_ADMIN,
          internalNotes: parsed.data.conflictReason || "Store status closure",
        },
      });
      await sendLoggedEmail({
        to: bk.customer.email,
        template: "admin_closure_cancel",
        subject: `Important update on your appointment (${bk.reference}) · ${SALON_CONFIG.name}`,
        relatedBookingId: bk.id,
        html: buildBookingEmailHtml({
          heading: "Appointment update",
          intro:
            parsed.data.conflictReason ||
            "We had to adjust our studio schedule today and cancelled your appointment. Please rebook at your convenience or call us.",
          reference: bk.reference,
          servicesLabel: bk.items.map((i) => i.serviceNameSnapshot).join(" + "),
          dateTimeLabel: formatInTimeZone(
            bk.startTime,
            SALON_CONFIG.timezone,
            "EEE, MMM d, yyyy 'at' h:mm a"
          ),
          staffLabel: bk.staff?.name || "Available specialist",
        }),
      });
    }
  }

  let validOwnerId: string | null = null;
  if (admin.id && admin.id !== "env-owner" && admin.id !== "owner") {
    const exists = await prisma.user.findUnique({
      where: { id: admin.id },
      select: { id: true },
    });
    if (exists) validOwnerId = exists.id;
  }

  const created = await prisma.storeStatus.create({
    data: {
      mode: parsed.data.mode,
      occupiedSlots: parsed.data.occupiedSlots ?? prev?.occupiedSlots ?? 0,
      message: parsed.data.message || null,
      waitMinutes: parsed.data.waitMinutes ?? null,
      autoRevertAt,
      reopensAt,
      setByUserId: validOwnerId,
    },
  });

  await recordAuditLog({
    actorUserId: validOwnerId,
    actorEmail: admin.email,
    action: "STORE_STATUS_UPDATE",
    entityType: "StoreStatus",
    entityId: created.id,
    before: prev,
    after: created,
  });

  clearPublicDataCache();
  revalidatePath("/");
  revalidatePath("/book");
  revalidatePath("/admin");

  return NextResponse.json({
    ok: true,
    status: created,
    affectedBookingsCount: affectedBookings.length,
    affectedBookings: affectedBookings.map((b) => ({
      id: b.id,
      reference: b.reference,
      customerName: b.customer.name,
      customerEmail: b.customer.email,
      startTime: b.startTime,
    })),
  });
}
