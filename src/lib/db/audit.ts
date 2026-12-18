import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function recordAuditLog(params: {
  actorUserId?: string;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId?: string;
  before?: unknown;
  after?: unknown;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorUserId: params.actorUserId || null,
        actorEmail: params.actorEmail || null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId || null,
        beforeJson: params.before
          ? (params.before as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        afterJson: params.after
          ? (params.after as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });
  } catch (err) {
    console.error("Audit log error:", err);
  }
}
