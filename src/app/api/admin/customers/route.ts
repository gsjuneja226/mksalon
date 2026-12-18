import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireAdminSession } from "@/lib/auth/admin-auth";
import { recordAuditLog } from "@/lib/db/audit";

const updateCustomerSchema = z.object({
  id: z.string().min(1),
  blocked: z.boolean(),
  blockReason: z.string().max(240).optional().nullable(),
  strikes: z.number().int().min(0).max(20),
  notes: z.string().max(600).optional().nullable(),
});

export async function PATCH(req: NextRequest) {
  const admin = await requireAdminSession();
  if (!admin || admin.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = updateCustomerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid customer update" }, { status: 400 });
  }

  const updated = await prisma.customer.update({
    where: { id: parsed.data.id },
    data: {
      blocked: parsed.data.blocked,
      blockReason: parsed.data.blockReason || null,
      strikes: parsed.data.strikes,
      notes: parsed.data.notes || null,
    },
  });

  await recordAuditLog({
    actorUserId: admin.id,
    actorEmail: admin.email,
    action: "CUSTOMER_UPDATED",
    entityType: "Customer",
    entityId: updated.id,
    after: updated,
  });

  return NextResponse.json({ ok: true, customer: updated });
}
