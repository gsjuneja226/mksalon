import crypto from "crypto";
import { cookies } from "next/headers";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { authConfig } from "./auth.config";

export const OWNER_COOKIE_NAME = "mk_owner_session";
export const OWNER_EMAIL = "mkthreadings@gmail.com";

function getOwnerSecret(): string {
  return process.env.AUTH_SECRET || "mk-salon-dev-owner-secret-change-me";
}

function getExpectedOwnerPassword(): string {
  return process.env.ADMIN_OWNER_PASSWORD || "Jalandhar@$1270";
}

export function verifyOwnerPassword(input: string): boolean {
  const a = crypto.createHash("sha256").update(input).digest();
  const b = crypto.createHash("sha256").update(getExpectedOwnerPassword()).digest();
  return crypto.timingSafeEqual(a, b);
}

export function signOwnerSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      email: OWNER_EMAIL,
      role: "OWNER",
      exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
    })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getOwnerSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyOwnerSessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getOwnerSecret())
    .update(payload)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      exp?: number;
      role?: string;
    };
    return parsed.role === "OWNER" && typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Staff & Admin Login",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase();
        const user = await prisma.user.findUnique({
          where: { email },
          include: { staff: { select: { id: true } } },
        });

        if (!user || !user.active) return null;

        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          staffId: user.staff?.id || null,
        };
      },
    }),
  ],
});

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
    if (!verifyOwnerSessionToken(token)) return null;

    return {
      id: "owner",
      email: OWNER_EMAIL,
      name: "Mikky Kaur (Owner)",
      role: "OWNER",
      staffId: null,
    };
  } catch {
    return null;
  }
}
