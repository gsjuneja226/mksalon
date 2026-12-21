import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { WalkInStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireAdminSession } from "@/lib/auth/admin-auth";

const walkInSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("ADD"),
    customerName: z.string().min(2),
    phone: z.string().optional(),
    serviceId: z.string().optional(),
    estimatedWaitMinutes: z.number().int().min(0).max(240).default(20),
  }),
  z.object({
    action: z.literal("STATUS"),
    id: z.string().min(1),
    status: z.nativeEnum(WalkInStatus),
  }),
]);

export async function POST(req: NextRequest) {
  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = walkInSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid walk-in request" }, { status: 400 });
  }

  if (parsed.data.action === "ADD") {
    const entry = await prisma.walkInQueueEntry.create({
      data: {
        customerName: parsed.data.customerName,
        phone: parsed.data.phone || null,
        serviceId: parsed.data.serviceId || null,
        estimatedWaitMinutes: parsed.data.estimatedWaitMinutes,
      },
    });
    revalidatePath("/");
    revalidatePath("/book");
    revalidatePath("/admin");
    return NextResponse.json({ ok: true, entry });
  }

  const updated = await prisma.walkInQueueEntry.update({
    where: { id: parsed.data.id },
    data: { status: parsed.data.status },
  });
  revalidatePath("/");
  revalidatePath("/book");
  revalidatePath("/admin");
  return NextResponse.json({ ok: true, entry: updated });
}
