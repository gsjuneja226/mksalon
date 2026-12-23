import { NextRequest, NextResponse } from "next/server";
import { OtpPurpose } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/lib/db/audit";
import { getClientIp } from "@/lib/security/rate-limit";
import { issueEmailOtp } from "@/lib/security/otp";
import { sendAdminOtpEmail } from "@/lib/email/send-otp";
import {
  OWNER_EMAIL,
  OWNER_OTP_PENDING_COOKIE_NAME,
  OWNER_OTP_PENDING_MAX_AGE_SECONDS,
  isSameOriginRequest,
  signOwnerOtpPendingToken,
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

    const otpResult = await issueEmailOtp({
      email: OWNER_EMAIL,
      purpose: OtpPurpose.LOGIN,
      ipAddress: ip,
      sendFn: async (email, code) => {
        await sendAdminOtpEmail(email, code);
      },
    });

    if (!otpResult.ok && !otpResult.retryAfterSeconds) {
      return NextResponse.json(
        { error: otpResult.error || "Too many verification attempts." },
        { status: 429 }
      );
    }

    const pendingToken = signOwnerOtpPendingToken(result.ownerUser);
    const res = NextResponse.json({
      ok: true,
      requiresOtp: true,
      maskedEmail: "mk***@gmail.com",
      cooldownSeconds: otpResult.retryAfterSeconds ?? 0,
    });
    res.cookies.set(OWNER_OTP_PENDING_COOKIE_NAME, pendingToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: OWNER_OTP_PENDING_MAX_AGE_SECONDS,
    });
    return res;
  } catch (err) {
    console.error("Admin login error:", err);
    const msg =
      err instanceof Error
        ? err.message
        : typeof err === "string"
          ? err
          : String(err ?? "");
    if (msg.includes("Resend failed") || msg.includes("Email provider")) {
      return NextResponse.json(
        { error: `Verification email failed: ${msg}` },
        { status: 502 }
      );
    }
    if (msg.includes("AUTH_SECRET")) {
      return NextResponse.json(
        { error: "Server auth secret (AUTH_SECRET) is not configured." },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: msg ? `Unable to sign in right now (${msg.slice(0, 160)})` : "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
