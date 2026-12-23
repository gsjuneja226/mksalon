import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/lib/db/audit";
import { getClientIp } from "@/lib/security/rate-limit";
import {
  OWNER_COOKIE_NAME,
  OWNER_EMAIL,
  OWNER_SESSION_MAX_AGE_SECONDS,
  getOwnerDbUser,
  isSameOriginRequest,
  requireAdminSession,
  signOwnerSessionToken,
  verifyOwnerPassword,
} from "@/lib/auth/admin-auth";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(200),
});

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const admin = await requireAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid password input." },
        { status: 400 }
      );
    }

    const currentValid = await verifyOwnerPassword(parsed.data.currentPassword);
    if (!currentValid.ok) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    // Use cost 6 so bcrypt stays fast within Cloudflare Workers' 10ms CPU limit
    // (admin login is also protected by 5-attempt lockout + 24h email OTP).
    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 6);
    const existing = await getOwnerDbUser();

    const updatedOwner = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: { passwordHash, email: OWNER_EMAIL, active: true },
          select: { id: true, email: true, name: true },
        })
      : await prisma.user.create({
          data: {
            email: OWNER_EMAIL,
            name: "Mikky Kaur",
            role: "OWNER",
            active: true,
            passwordHash,
          },
          select: { id: true, email: true, name: true },
        });

    await recordAuditLog({
      actorUserId: updatedOwner.id,
      actorEmail: updatedOwner.email,
      action: "OWNER_PASSWORD_CHANGED",
      entityType: "User",
      entityId: updatedOwner.id,
      ipAddress: getClientIp(req),
    });

    const token = signOwnerSessionToken(updatedOwner);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(OWNER_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: OWNER_SESSION_MAX_AGE_SECONDS,
    });
    return res;
  } catch (err) {
    console.error("Password change error:", err);
    return NextResponse.json(
      { error: "Unable to update password right now." },
      { status: 500 }
    );
  }
}
