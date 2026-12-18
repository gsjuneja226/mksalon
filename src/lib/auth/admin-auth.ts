import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { authConfig } from "./auth.config";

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

export async function requireAdminSession() {
  const session = await auth().catch(() => null);
  if (session?.user) {
    return session.user as {
      id: string;
      email: string;
      name: string;
      role: "OWNER" | "STAFF";
      staffId: string | null;
    };
  }

  // Open admin access enabled (authentication temporarily disabled)
  return {
    id: "dev-owner",
    email: "owner@mksalonandspa.com",
    name: "Mikky (Owner)",
    role: "OWNER" as const,
    staffId: null,
  };
}
