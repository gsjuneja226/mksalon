import { NextRequest, NextResponse } from "next/server";
import { OtpPurpose } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { normalizeEmail, verifyEmailOtp } from "@/lib/security/otp";
import { createCustomerSession } from "@/lib/auth/customer-session";
import { getClientIp } from "@/lib/security/rate-limit";

const verifySchema = z.object({
  email: z.string().trim().email(),
  code: z.string().trim().length(6, "Enter the 6-digit code"),
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid verification payload" },
        { status: 400 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const result = await verifyEmailOtp({
      email,
      code: parsed.data.code,
      purpose: OtpPurpose.LOGIN,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    const now = new Date();
    const existing = await prisma.customer.findUnique({ where: { email } });

    const customer = existing
      ? await prisma.customer.update({
          where: { id: existing.id },
          data: {
            verifiedEmail: true,
            verifiedAt: existing.verifiedAt ?? now,
            deletedAt: null,
            name: parsed.data.name || existing.name,
            phone: parsed.data.phone !== undefined ? parsed.data.phone || null : existing.phone,
          },
        })
      : await prisma.customer.create({
          data: {
            email,
            name: parsed.data.name || email.split("@")[0],
            phone: parsed.data.phone || null,
            verifiedEmail: true,
            verifiedAt: now,
          },
        });

    await createCustomerSession({
      customerId: customer.id,
      userAgent: req.headers.get("user-agent") || undefined,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({
      ok: true,
      customer: {
        id: customer.id,
        email: customer.email,
        name: customer.name,
        phone: customer.phone,
        verifiedEmail: customer.verifiedEmail,
        blocked: customer.blocked,
      },
    });
  } catch (err) {
    console.error("verify-code error:", err);
    return NextResponse.json(
      { error: "Unable to verify code right now." },
      { status: 500 }
    );
  }
}
