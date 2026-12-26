import crypto from "crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";

export const OWNER_COOKIE_NAME = "mk_owner_session";
export const OWNER_OTP_PENDING_COOKIE_NAME = "mk_owner_otp_pending";
export const OWNER_EMAIL = "mkthreadings@gmail.com";
export const OWNER_SESSION_MAX_AGE_SECONDS = 24 * 60 * 60; // 24 hours (re-verify OTP every 24h)
export const OWNER_OTP_PENDING_MAX_AGE_SECONDS = 10 * 60; // 10 minutes

// Ephemeral fallback ONLY for local dev if AUTH_SECRET isn't configured (lazy so
// we never invoke crypto.randomBytes at module scope on Cloudflare Workers).
let devFallbackSecret: string | null = null;

function getOwnerSecret(): string | null {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV !== "production") {
    if (!devFallbackSecret) {
      devFallbackSecret = crypto.randomBytes(32).toString("hex");
    }
    return devFallbackSecret;
  }
  return null;
}

/**
 * Verifies same-origin for state-changing admin endpoints (CSRF protection).
 */
export function isSameOriginRequest(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // Non-browser / same-origin fetch without Origin header
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function getOwnerDbUser() {
  const byEmail = await prisma.user.findUnique({
    where: { email: OWNER_EMAIL },
    select: { id: true, email: true, name: true, role: true, active: true, passwordHash: true },
  });
  if (byEmail && byEmail.active && byEmail.role === "OWNER") return byEmail;

  return prisma.user.findFirst({
    where: { role: "OWNER", active: true },
    orderBy: { createdAt: "asc" },
    select: { id: true, email: true, name: true, role: true, active: true, passwordHash: true },
  });
}

const PBKDF2_ITERATIONS = 50_000;

export async function hashOwnerPasswordFast(password: string): Promise<string> {
  const saltBytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(saltBytes);
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derived = await globalThis.crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: saltBytes, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    key,
    256
  );
  const saltHex = Array.from(saltBytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const hashHex = Array.from(new Uint8Array(derived), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("");
  return `pbkdf2$${PBKDF2_ITERATIONS}$${saltHex}$${hashHex}`;
}

async function verifyPbkdf2Hash(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = Number(parts[1]);
  const saltHex = parts[2];
  const expectedHex = parts[3];
  if (!Number.isFinite(iterations) || iterations <= 0 || saltHex.length % 2 !== 0) {
    return false;
  }
  const saltBytes = new Uint8Array(saltHex.length / 2);
  for (let i = 0; i < saltBytes.length; i++) {
    saltBytes[i] = parseInt(saltHex.slice(i * 2, i * 2 + 2), 16);
  }
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derived = await globalThis.crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: saltBytes, iterations, hash: "SHA-256" },
    key,
    256
  );
  const actualBuf = Buffer.from(new Uint8Array(derived));
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export async function verifyOwnerPassword(input: string): Promise<{
  ok: boolean;
  ownerUser: { id: string; email: string; name: string } | null;
}> {
  if (!input) return { ok: false, ownerUser: null };

  // 1. Primary: native Web Crypto PBKDF2 (fast <1ms on Cloudflare Workers) or
  //    legacy bcrypt verification against the OWNER User row in Postgres.
  try {
    const owner = await getOwnerDbUser();
    if (owner?.passwordHash?.startsWith("pbkdf2$")) {
      const match = await verifyPbkdf2Hash(input, owner.passwordHash);
      if (match) {
        return {
          ok: true,
          ownerUser: { id: owner.id, email: owner.email, name: owner.name || "Mikky Kaur" },
        };
      }
      return { ok: false, ownerUser: null };
    }
    if (owner?.passwordHash && owner.passwordHash.startsWith("$2")) {
      const match = await bcrypt.compare(input, owner.passwordHash);
      if (match) {
        // Transparently upgrade legacy bcrypt hash to native Web Crypto PBKDF2
        try {
          const fastHash = await hashOwnerPasswordFast(input);
          await prisma.user.update({
            where: { id: owner.id },
            data: { passwordHash: fastHash },
          });
        } catch {
          // Non-fatal if upgrade write fails
        }
        return {
          ok: true,
          ownerUser: { id: owner.id, email: owner.email, name: owner.name || "Mikky Kaur" },
        };
      }
      // If DB password hash is set, do NOT fall back to an older env password
      return { ok: false, ownerUser: null };
    }
  } catch {
    // Fall through to env check only if DB lookup itself fails
  }

  // 2. Fallback: ADMIN_OWNER_PASSWORD env var (constant-time compare, never hardcoded)
  const envPass = process.env.ADMIN_OWNER_PASSWORD;
  if (!envPass) return { ok: false, ownerUser: null };

  const a = crypto.createHash("sha256").update(input).digest();
  const b = crypto.createHash("sha256").update(envPass).digest();
  if (!crypto.timingSafeEqual(a, b)) return { ok: false, ownerUser: null };

  return {
    ok: true,
    ownerUser: { id: "env-owner", email: OWNER_EMAIL, name: "Mikky Kaur" },
  };
}

export function signOwnerSessionToken(owner: {
  id: string;
  email: string;
  name: string;
}): string {
  const secret = getOwnerSecret();
  if (!secret) {
    throw new Error("AUTH_SECRET is not configured in production.");
  }
  const payload = Buffer.from(
    JSON.stringify({
      uid: owner.id,
      email: owner.email,
      name: owner.name,
      role: "OWNER",
      exp: Date.now() + OWNER_SESSION_MAX_AGE_SECONDS * 1000,
    })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function signOwnerOtpPendingToken(owner: {
  id: string;
  email: string;
  name: string;
}): string {
  const secret = getOwnerSecret();
  if (!secret) {
    throw new Error("AUTH_SECRET is not configured in production.");
  }
  const payload = Buffer.from(
    JSON.stringify({
      uid: owner.id,
      email: owner.email,
      name: owner.name,
      step: "OTP_PENDING",
      exp: Date.now() + OWNER_OTP_PENDING_MAX_AGE_SECONDS * 1000,
    })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyOwnerOtpPendingToken(token: string | undefined): {
  uid: string;
  email: string;
  name: string;
} | null {
  if (!token) return null;
  const secret = getOwnerSecret();
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      uid?: string;
      email?: string;
      name?: string;
      exp?: number;
      step?: string;
    };
    if (
      parsed.step === "OTP_PENDING" &&
      typeof parsed.exp === "number" &&
      parsed.exp > Date.now()
    ) {
      return {
        uid: parsed.uid || "env-owner",
        email: parsed.email || OWNER_EMAIL,
        name: parsed.name || "Mikky Kaur",
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function verifyOwnerSessionToken(token: string | undefined): {
  uid: string;
  email: string;
  name: string;
} | null {
  if (!token) return null;
  const secret = getOwnerSecret();
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      uid?: string;
      email?: string;
      name?: string;
      exp?: number;
      role?: string;
    };
    if (
      parsed.role === "OWNER" &&
      typeof parsed.exp === "number" &&
      parsed.exp > Date.now()
    ) {
      return {
        uid: parsed.uid || "env-owner",
        email: parsed.email || OWNER_EMAIL,
        name: parsed.name || "Mikky Kaur",
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function requireAdminSession(): Promise<{
  id: string;
  email: string;
  name: string;
  role: "OWNER" | "STAFF";
  staffId: string | null;
} | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(OWNER_COOKIE_NAME)?.value;
    const verified = verifyOwnerSessionToken(token);
    if (!verified) return null;

    return {
      id: verified.uid,
      email: verified.email,
      name: verified.name,
      role: "OWNER",
      staffId: null,
    };
  } catch {
    return null;
  }
}
