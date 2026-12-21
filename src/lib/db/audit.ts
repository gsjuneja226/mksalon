import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function recordAuditLog(params: {
  actorUserId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  ipAddress?: string | null;
}) {
  try {
    let validUserId: string | null = null;
    if (params.actorUserId && params.actorUserId !== "owner") {
      const exists = await prisma.user.findUnique({
        where: { id: params.actorUserId },
        select: { id: true },
      });
      if (exists) validUserId = exists.id;
    }

    await prisma.auditLog.create({
      data: {
        actorUserId: validUserId,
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
        ipAddress: params.ipAddress || null,
      },
    });
  } catch (err) {
    console.error("Audit log error:", err);
  }
}
