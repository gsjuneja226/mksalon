import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireAdminSession } from "@/lib/auth/admin-auth";
import { recordAuditLog } from "@/lib/db/audit";

const updateSettingsSchema = z.object({
  settings: z.record(z.string(), z.string()),
});

export async function PATCH(req: NextRequest) {
  const admin = await requireAdminSession();
  if (!admin || admin.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings payload" }, { status: 400 });
  }

  for (const [key, value] of Object.entries(parsed.data.settings)) {
    await prisma.setting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }

  await recordAuditLog({
    actorUserId: admin.id,
    actorEmail: admin.email,
    action: "SETTINGS_UPDATED",
    entityType: "Setting",
    after: parsed.data.settings,
  });

  return NextResponse.json({ ok: true });
}
