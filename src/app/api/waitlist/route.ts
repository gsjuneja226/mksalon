import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getCurrentCustomer } from "@/lib/auth/customer-session";

const waitlistSchema = z.object({
  serviceId: z.string().min(1),
  staffId: z.string().nullable().optional(),
  desiredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  desiredWindowStart: z.string().optional(),
  desiredWindowEnd: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const customer = await getCurrentCustomer();
    if (!customer) {
      return NextResponse.json({ error: "Sign in required to join waitlist" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = waitlistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid waitlist request" }, { status: 400 });
    }

    const entry = await prisma.waitlistEntry.create({
      data: {
        customerId: customer.id,
        serviceId: parsed.data.serviceId,
        staffId: parsed.data.staffId || null,
        desiredDate: new Date(`${parsed.data.desiredDate}T00:00:00.000Z`),
        desiredWindowStart: parsed.data.desiredWindowStart || null,
        desiredWindowEnd: parsed.data.desiredWindowEnd || null,
      },
    });

    return NextResponse.json({ ok: true, entry });
  } catch (err) {
    console.error("Waitlist error:", err);
    return NextResponse.json(
      { error: "Unable to join waitlist right now. Please try again." },
      { status: 500 }
    );
  }
}
