import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { auth as clerkAuth, currentUser } from "@clerk/nextjs/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { authConfig } from "./auth.config";

export const ALLOWED_OWNER_EMAIL = (
  process.env.ADMIN_ALLOWED_EMAIL || "mkthreadings@gmail.com"
)
  .trim()
  .toLowerCase();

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
    const { userId } = await clerkAuth();
    if (!userId) return null;

    const user = await currentUser();
    if (!user) return null;

    const verifiedEmails = user.emailAddresses
      .filter((e) => e.verification?.status === "verified")
      .map((e) => e.emailAddress.trim().toLowerCase());

    if (!verifiedEmails.includes(ALLOWED_OWNER_EMAIL)) {
      return null;
    }

    return {
      id: user.id,
      email: ALLOWED_OWNER_EMAIL,
      name: user.fullName || "Mikky Kaur (Owner)",
      role: "OWNER" as const,
      staffId: null,
    };
  } catch {
    return null;
  }
}
