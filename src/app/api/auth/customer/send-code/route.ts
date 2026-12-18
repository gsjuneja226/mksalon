import { NextRequest, NextResponse } from "next/server";
import { OtpPurpose } from "@prisma/client";
import { z } from "zod";
import { issueEmailOtp, hashBookingDraft } from "@/lib/security/otp";
import { getClientIp, verifyTurnstileToken } from "@/lib/security/rate-limit";
import { sendOtpEmail } from "@/lib/email/send-otp";

const sendCodeSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  purpose: z.enum(["LOGIN", "BOOKING"]).default("LOGIN"),
  turnstileToken: z.string().optional(),
  website: z.string().optional(), // honeypot
  bookingDraft: z
    .object({
      serviceIds: z.array(z.string().min(1)).min(1),
      staffId: z.string().nullable(),
      startTimeIso: z.string().min(1),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = sendCodeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email address" },
        { status: 400 }
      );
    }

    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      return NextResponse.json({
        ok: true,
        message: "If your email is valid, a 6-digit verification code has been sent.",
      });
    }

    const turnstileOk = await verifyTurnstileToken(parsed.data.turnstileToken);
    if (!turnstileOk) {
      return NextResponse.json(
        { error: "Bot verification failed. Please try again." },
        { status: 400 }
      );
    }

    const purpose =
      parsed.data.purpose === "BOOKING" ? OtpPurpose.BOOKING : OtpPurpose.LOGIN;

    if (purpose === OtpPurpose.BOOKING && !parsed.data.bookingDraft) {
      return NextResponse.json(
        { error: "Missing appointment details for booking verification." },
        { status: 400 }
      );
    }

    const bookingDraftHash = parsed.data.bookingDraft
      ? hashBookingDraft(parsed.data.bookingDraft)
      : undefined;

    const result = await issueEmailOtp({
      email: parsed.data.email,
      purpose,
      ipAddress: getClientIp(req),
      bookingDraftHash,
      sendFn: sendOtpEmail,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, retryAfterSeconds: result.retryAfterSeconds },
        { status: 429 }
      );
    }

    // Generic response that does not reveal whether an account exists
    return NextResponse.json({
      ok: true,
      message: "If your email is valid, a 6-digit verification code has been sent.",
    });
  } catch (err) {
    console.error("send-code error:", err);
    return NextResponse.json(
      { error: "Unable to send verification code right now." },
      { status: 500 }
    );
  }
}
