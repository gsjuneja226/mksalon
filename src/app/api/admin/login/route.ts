import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  OWNER_COOKIE_NAME,
  signOwnerSessionToken,
  verifyOwnerPassword,
} from "@/lib/auth/admin-auth";

const bodySchema = z.object({
  password: z.string().min(1, "Enter the owner password"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Password is required" },
        { status: 400 }
      );
    }

    if (!verifyOwnerPassword(parsed.data.password)) {
      return NextResponse.json(
        { error: "Incorrect owner password." },
        { status: 401 }
      );
    }

    const token = signOwnerSessionToken();
    const res = NextResponse.json({ ok: true });
    res.cookies.set(OWNER_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Unable to sign in." }, { status: 500 });
  }
}
