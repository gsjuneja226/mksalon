import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/lib/db/audit";
import { getClientIp } from "@/lib/security/rate-limit";
import {
  OWNER_COOKIE_NAME,
  OWNER_EMAIL,
  OWNER_SESSION_MAX_AGE_SECONDS,
  isSameOriginRequest,
  signOwnerSessionToken,
  verifyOwnerPassword,
} from "@/lib/auth/admin-auth";

const bodySchema = z.object({
  password: z.string().min(1, "Enter the owner password").max(200),
});

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);

  try {
    const body = await req.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Password is required." },
        { status: 400 }
      );
    }

    // DB-backed rate limit: max 5 failed logins per 15 min per IP
    const windowStart = new Date(Date.now() - LOCKOUT_WINDOW_MS);
    const failedAttempts = await prisma.auditLog
      .findMany({
        where: {
          action: "ADMIN_LOGIN_FAILED",
          ipAddress: ip,
          createdAt: { gte: windowStart },
        },
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
        take: MAX_FAILED_ATTEMPTS,
      })
      .catch(() => []);

    if (failedAttempts.length >= MAX_FAILED_ATTEMPTS) {
      const oldestMs = failedAttempts[0].createdAt.getTime();
      const minutesLeft = Math.max(
        1,
        Math.ceil((oldestMs + LOCKOUT_WINDOW_MS - Date.now()) / 60000)
      );
      return NextResponse.json(
        {
          error: `Too many failed attempts. Please wait ${minutesLeft} minute${
            minutesLeft === 1 ? "" : "s"
          } and try again.`,
        },
        { status: 429 }
      );
    }

    const result = await verifyOwnerPassword(parsed.data.password);
    if (!result.ok || !result.ownerUser) {
      await recordAuditLog({
        actorEmail: OWNER_EMAIL,
        action: "ADMIN_LOGIN_FAILED",
        entityType: "AdminAuth",
        ipAddress: ip,
      });
      const remaining = Math.max(0, MAX_FAILED_ATTEMPTS - (failedAttempts.length + 1));
      return NextResponse.json(
        {
          error:
            remaining > 0
              ? `Incorrect password. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
              : "Too many failed attempts. Please wait 15 minutes and try again.",
        },
        { status: 401 }
      );
    }

    const token = signOwnerSessionToken(result.ownerUser);
    await recordAuditLog({
      actorUserId: result.ownerUser.id,
      actorEmail: result.ownerUser.email,
      action: "ADMIN_LOGIN_SUCCESS",
      entityType: "AdminAuth",
      ipAddress: ip,
    });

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
    console.error("Admin login error:", err);
    return NextResponse.json({ error: "Unable to sign in right now." }, { status: 500 });
  }
}
