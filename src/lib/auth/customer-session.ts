import crypto from "crypto";
import { cookies } from "next/headers";
import { auth as clerkAuth, currentUser } from "@clerk/nextjs/server";
import { prisma } from "@/lib/db/prisma";

const COOKIE_NAME = "mk_customer_session";
const SESSION_TTL_DAYS = 30;
const CLERK_PROFILE_CACHE_TTL_MS = 10 * 60 * 1000;
const clerkProfileCache = new Map<
  string,
  { email: string; name: string; verified: boolean; expiresAt: number }
>();

function hashSessionToken(token: string): string {
  const secret = process.env.CUSTOMER_SESSION_SECRET || "dev-customer-session-secret";
  return crypto.createHmac("sha256", secret).update(token).digest("hex");
}

export async function createCustomerSession(params: {
  customerId: string;
  userAgent?: string;
  ipAddress?: string;
}) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.customerSession.create({
    data: {
      customerId: params.customerId,
      tokenHash,
      expiresAt,
      userAgent: params.userAgent,
      ipAddress: params.ipAddress,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function isClerkCustomerSession(): Promise<boolean> {
  if (!process.env.CLERK_SECRET_KEY || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return false;
  }
  try {
    const { userId } = await clerkAuth();
    return Boolean(userId);
  } catch {
    return false;
  }
}

export async function getCurrentCustomer() {
  try {
    if (process.env.CLERK_SECRET_KEY && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
      const { userId, sessionClaims } = await clerkAuth();
      if (userId) {
        let email = "";
        let primaryVerified = false;
        let clerkName = "";

        // 1. Check short-lived in-isolate cache first to skip extra currentUser() API calls
        const cached = clerkProfileCache.get(userId);
        if (cached && cached.expiresAt > Date.now()) {
          email = cached.email;
          primaryVerified = cached.verified;
          clerkName = cached.name;
        } else {
          // 2. Check sessionClaims before falling back to Clerk's currentUser() fetch
          const claims = sessionClaims as Record<string, unknown> | null | undefined;
          const claimEmail =
            typeof claims?.email === "string"
              ? claims.email.trim().toLowerCase()
              : typeof claims?.primary_email_address === "string"
                ? claims.primary_email_address.trim().toLowerCase()
                : "";

          if (claimEmail) {
            email = claimEmail;
            primaryVerified = true;
            clerkName =
              typeof claims?.name === "string" && claims.name.trim()
                ? claims.name.trim()
                : email.split("@")[0];
          } else {
            const user = await currentUser();
            email =
              (
                user?.primaryEmailAddress?.emailAddress ||
                user?.emailAddresses?.[0]?.emailAddress
              )
                ?.trim()
                .toLowerCase() || "";

            primaryVerified =
              user?.primaryEmailAddress?.verification?.status === "verified" ||
              user?.emailAddresses?.some(
                (e) =>
                  e.emailAddress.trim().toLowerCase() === email &&
                  e.verification?.status === "verified"
              ) ||
              false;

            clerkName =
              [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
              user?.username ||
              email.split("@")[0];
          }

          if (email) {
            if (clerkProfileCache.size > 500) clerkProfileCache.clear();
            clerkProfileCache.set(userId, {
              email,
              name: clerkName,
              verified: primaryVerified,
              expiresAt: Date.now() + CLERK_PROFILE_CACHE_TTL_MS,
            });
          }
        }

        if (email) {

          const existing = await prisma.customer.findUnique({ where: { email } });
          if (existing) {
            if (existing.deletedAt) return null;
            const needsUpdate =
              (!existing.verifiedEmail && primaryVerified) ||
              (!existing.name?.trim() && Boolean(clerkName));
            if (needsUpdate) {
              return await prisma.customer.update({
                where: { id: existing.id },
                data: {
                  verifiedEmail: existing.verifiedEmail || primaryVerified,
                  verifiedAt: existing.verifiedAt ?? (primaryVerified ? new Date() : null),
                  ...(existing.name?.trim() ? {} : { name: clerkName }),
                },
              });
            }
            return existing;
          }

          return await prisma.customer.create({
            data: {
              email,
              name: clerkName,
              verifiedEmail: primaryVerified,
              verifiedAt: primaryVerified ? new Date() : null,
            },
          });
        }
      }
    }

    const cookieStore = await cookies();
    const rawToken = cookieStore.get(COOKIE_NAME)?.value;
    if (!rawToken) return null;

    const tokenHash = hashSessionToken(rawToken);
    const session = await prisma.customerSession.findUnique({
      where: { tokenHash },
      include: { customer: true },
    });

    if (!session || session.expiresAt <= new Date() || session.customer.deletedAt) {
      return null;
    }

    // Sliding expiry: extend if older than 1 day since last activity
    const oneDayMs = 24 * 60 * 60 * 1000;
    if (Date.now() - session.lastActiveAt.getTime() > oneDayMs) {
      const nextExpiresAt = new Date(Date.now() + SESSION_TTL_DAYS * oneDayMs);
      await prisma.customerSession.update({
        where: { id: session.id },
        data: { lastActiveAt: new Date(), expiresAt: nextExpiresAt },
      });
    }

    return session.customer;
  } catch {
    return null;
  }
}

export async function revokeCurrentCustomerSession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    await prisma.customerSession.deleteMany({ where: { tokenHash } }).catch(() => {});
  }
  cookieStore.delete(COOKIE_NAME);
}
