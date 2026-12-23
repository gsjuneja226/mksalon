import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { isSameOriginRequest, requireAdminSession } from "@/lib/auth/admin-auth";

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await prisma.bookingItem.deleteMany({});
    await prisma.booking.deleteMany({});
    await prisma.waitlistEntry.deleteMany({});
    await prisma.walkInQueueEntry.deleteMany({});
    await prisma.bookingDraft.deleteMany({});
    await prisma.customerSession.deleteMany({});
    await prisma.otpCode.deleteMany({});
    await prisma.notificationLog.deleteMany({});
    await prisma.auditLog.deleteMany({});
    await prisma.customer.deleteMany({});

    revalidatePath("/admin");
    revalidatePath("/admin/appointments");
    revalidatePath("/admin/customers");
    revalidatePath("/admin/upcoming");
    revalidatePath("/admin/settings");

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Clear test data error:", err);
    return NextResponse.json(
      { error: "Unable to clear test data right now. Please try again." },
      { status: 500 }
    );
  }
}
