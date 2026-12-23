import { NextRequest, NextResponse } from "next/server";
import { OtpPurpose } from "@prisma/client";
import { z } from "zod";
import { recordAuditLog } from "@/lib/db/audit";
import { getClientIp } from "@/lib/security/rate-limit";
import { issueEmailOtp, verifyEmailOtp } from "@/lib/security/otp";
import { sendAdminOtpEmail } from "@/lib/email/send-otp";
import {
  OWNER_COOKIE_NAME,
  OWNER_EMAIL,
  OWNER_OTP_PENDING_COOKIE_NAME,
  OWNER_SESSION_MAX_AGE_SECONDS,
  isSameOriginRequest,
  signOwnerSessionToken,
  verifyOwnerOtpPendingToken,
} from "@/lib/auth/admin-auth";

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("verify"),
    code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit verification code"),
  }),
  z.object({
    action: z.literal("resend"),
  }),
]);

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const pendingToken = req.cookies.get(OWNER_OTP_PENDING_COOKIE_NAME)?.value;
  const pendingOwner = verifyOwnerOtpPendingToken(pendingToken);
  if (!pendingOwner) {
    return NextResponse.json(
      { error: "Verification session expired. Please enter your owner password again.", expired: true },
      { status: 401 }
    );
  }

  const ip = getClientIp(req);

  try {
    const raw = await req.json();
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request." },
        { status: 400 }
      );
    }

    if (parsed.data.action === "resend") {
      const otpResult = await issueEmailOtp({
        email: OWNER_EMAIL,
        purpose: OtpPurpose.LOGIN,
        ipAddress: ip,
        sendFn: async (email, code) => {
          await sendAdminOtpEmail(email, code);
        },
      });
      if (!otpResult.ok) {
        return NextResponse.json(
          { error: otpResult.error || "Please wait before requesting another code." },
          { status: 429 }
        );
      }
      return NextResponse.json({ ok: true });
    }

    const verifyResult = await verifyEmailOtp({
      email: OWNER_EMAIL,
      code: parsed.data.code,
      purpose: OtpPurpose.LOGIN,
    });

    if (!verifyResult.ok) {
      await recordAuditLog({
        actorUserId: pendingOwner.uid,
        actorEmail: pendingOwner.email,
        action: "ADMIN_OTP_FAILED",
        entityType: "AdminAuth",
        ipAddress: ip,
      });
      return NextResponse.json(
        { error: verifyResult.error || "Invalid verification code." },
        { status: 400 }
      );
    }

    const sessionToken = signOwnerSessionToken({
      id: pendingOwner.uid,
      email: pendingOwner.email,
      name: pendingOwner.name,
    });
    await recordAuditLog({
      actorUserId: pendingOwner.uid,
      actorEmail: pendingOwner.email,
      action: "ADMIN_LOGIN_SUCCESS",
      entityType: "AdminAuth",
      ipAddress: ip,
    });

    const res = NextResponse.json({ ok: true });
    res.cookies.delete(OWNER_OTP_PENDING_COOKIE_NAME);
    res.cookies.set(OWNER_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: OWNER_SESSION_MAX_AGE_SECONDS,
    });
    return res;
  } catch (err) {
    console.error("Admin OTP verification error:", err);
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
      {
        error: msg
          ? `Unable to verify code right now (${msg.slice(0, 160)})`
          : "Unable to verify code right now. Please try again.",
      },
      { status: 500 }
    );
  }
}
