import crypto from "crypto";
import { OtpPurpose } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export const OTP_EXPIRY_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const OTP_MAX_PER_HOUR = 5;

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "10minutemail.com",
  "tempmail.com",
  "yopmail.com",
  "trashmail.com",
  "sharklasers.com",
  "throwawaymail.com",
]);

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isDisposableEmail(email: string): boolean {
  const domain = normalizeEmail(email).split("@")[1] || "";
  return DISPOSABLE_EMAIL_DOMAINS.has(domain);
}

export function generateSixDigitOtp(): string {
  // Use Web Crypto API so it works identically in Node.js and Cloudflare Workers
  const buf = new Uint32Array(1);
  const limit = 4_294_000_000; // largest multiple of 1_000_000 <= 2^32
  let val = 0;
  do {
    globalThis.crypto.getRandomValues(buf);
    val = buf[0];
  } while (val >= limit);
  return (val % 1_000_000).toString().padStart(6, "0");
}

export function generateSalt(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function hashOtpCode(code: string, salt: string): string {
  return crypto.createHmac("sha256", salt).update(code).digest("hex");
}

export function verifyOtpHash(code: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashOtpCode(code, salt), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function hashBookingDraft(payload: {
  serviceIds: string[];
  staffId: string | null;
  startTimeIso: string;
}): string {
  const normalized = JSON.stringify({
    serviceIds: [...payload.serviceIds].sort(),
    staffId: payload.staffId || "ANY",
    startTimeIso: new Date(payload.startTimeIso).toISOString(),
  });
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

export interface IssueOtpResult {
  ok: boolean;
  error?: string;
  retryAfterSeconds?: number;
}

export async function issueEmailOtp(params: {
  email: string;
  purpose: OtpPurpose;
  ipAddress: string;
  bookingDraftHash?: string;
  sendFn: (email: string, code: string, purpose: OtpPurpose) => Promise<void>;
}): Promise<IssueOtpResult> {
  const identity = normalizeEmail(params.email);
  if (isDisposableEmail(identity)) {
    return {
      ok: false,
      error: "Please use a permanent email address rather than a disposable inbox.",
    };
  }

  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const cooldownCutoff = new Date(now.getTime() - OTP_RESEND_COOLDOWN_SECONDS * 1000);

  // Check resend cooldown (60s)
  const latest = await prisma.otpCode.findFirst({
    where: { identity, purpose: params.purpose },
    orderBy: { createdAt: "desc" },
  });

  if (latest && latest.createdAt > cooldownCutoff) {
    const retryAfterSeconds = Math.ceil(
      (latest.createdAt.getTime() + OTP_RESEND_COOLDOWN_SECONDS * 1000 - now.getTime()) / 1000
    );
    return {
      ok: false,
      error: `Please wait ${retryAfterSeconds} seconds before requesting another code.`,
      retryAfterSeconds,
    };
  }

  // Check hourly limit per identity and per IP
  const [identityCount, ipCount] = await Promise.all([
    prisma.otpCode.count({
      where: { identity, createdAt: { gte: oneHourAgo } },
    }),
    prisma.otpCode.count({
      where: { ipAddress: params.ipAddress, createdAt: { gte: oneHourAgo } },
    }),
  ]);

  if (identityCount >= OTP_MAX_PER_HOUR || ipCount >= OTP_MAX_PER_HOUR * 2) {
    return {
      ok: false,
      error: "Too many verification codes requested. Please try again in an hour or call the salon.",
    };
  }

  // Invalidate any prior unconsumed codes for this identity & purpose.
  // Use findMany + update instead of updateMany because PrismaNeonHttp does not
  // support the implicit transaction that Prisma 6 wraps around updateMany.
  const priorCodes = await prisma.otpCode.findMany({
    where: { identity, purpose: params.purpose, consumedAt: null },
    select: { id: true },
  });
  if (priorCodes.length > 0) {
    await Promise.all(
      priorCodes.map((row) =>
        prisma.otpCode.update({
          where: { id: row.id },
          data: { consumedAt: now },
        })
      )
    );
  }

  const code = generateSixDigitOtp();
  const salt = generateSalt();
  const codeHash = hashOtpCode(code, salt);
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await prisma.otpCode.create({
    data: {
      identity,
      purpose: params.purpose,
      codeHash,
      salt,
      expiresAt,
      maxAttempts: OTP_MAX_ATTEMPTS,
      bookingDraftHash: params.bookingDraftHash ?? null,
      ipAddress: params.ipAddress,
    },
  });

  await params.sendFn(identity, code, params.purpose);
  return { ok: true };
}

export interface VerifyOtpResult {
  ok: boolean;
  error?: string;
}

export async function verifyEmailOtp(params: {
  email: string;
  code: string;
  purpose: OtpPurpose;
  bookingDraftHash?: string;
}): Promise<VerifyOtpResult> {
  const identity = normalizeEmail(params.email);
  const cleanCode = params.code.trim();

  if (!/^\d{6}$/.test(cleanCode)) {
    return { ok: false, error: "Please enter the 6-digit verification code." };
  }

  const now = new Date();
  const record = await prisma.otpCode.findFirst({
    where: {
      identity,
      purpose: params.purpose,
      consumedAt: null,
    },
    orderBy: { createdAt: "desc" },
  });

  if (!record) {
    return { ok: false, error: "Invalid or expired verification code." };
  }

  if (record.expiresAt <= now) {
    await prisma.otpCode.update({
      where: { id: record.id },
      data: { consumedAt: now },
    });
    return { ok: false, error: "This verification code has expired. Please request a new one." };
  }

  if (record.attempts >= record.maxAttempts) {
    await prisma.otpCode.update({
      where: { id: record.id },
      data: { consumedAt: now },
    });
    return { ok: false, error: "Too many incorrect attempts. Please request a new code." };
  }

  if (
    params.purpose === OtpPurpose.BOOKING &&
    record.bookingDraftHash !== (params.bookingDraftHash ?? null)
  ) {
    return {
      ok: false,
      error: "Your appointment details changed. Please request a fresh verification code.",
    };
  }

  const valid = verifyOtpHash(cleanCode, record.salt, record.codeHash);
  if (!valid) {
    const nextAttempts = record.attempts + 1;
    await prisma.otpCode.update({
      where: { id: record.id },
      data: {
        attempts: nextAttempts,
        consumedAt: nextAttempts >= record.maxAttempts ? now : null,
      },
    });
    const remaining = record.maxAttempts - nextAttempts;
    return {
      ok: false,
      error:
        remaining > 0
          ? `Incorrect code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
          : "Too many incorrect attempts. Please request a new code.",
    };
  }

  // Single-use: consume immediately
  await prisma.otpCode.update({
    where: { id: record.id },
    data: { consumedAt: now },
  });

  return { ok: true };
}
