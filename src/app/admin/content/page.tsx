import { WalkInStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { ContentAndQueueManager } from "@/components/admin/content-manager";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  const [walkIns, messages] = await Promise.all([
    prisma.walkInQueueEntry.findMany({
      where: { status: WalkInStatus.WAITING },
      orderBy: { createdAt: "asc" },
    }),
    prisma.contactMessage.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  return <ContentAndQueueManager walkIns={walkIns} messages={messages} />;
}
