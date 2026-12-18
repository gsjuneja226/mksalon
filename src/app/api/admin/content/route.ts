import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireAdminSession } from "@/lib/auth/admin-auth";

const contentSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("ADD_GALLERY"),
    title: z.string().min(2),
    category: z.string().min(2),
    imageUrl: z.string().url(),
    altText: z.string().min(2),
    caption: z.string().optional(),
  }),
  z.object({
    action: z.literal("ADD_TESTIMONIAL"),
    authorName: z.string().min(2),
    serviceLabel: z.string().min(2),
    quote: z.string().min(5),
    rating: z.number().int().min(1).max(5).default(5),
  }),
  z.object({
    action: z.literal("ADD_FAQ"),
    category: z.string().min(2),
    question: z.string().min(5),
    answer: z.string().min(5),
  }),
  z.object({
    action: z.literal("MARK_CONTACT_READ"),
    id: z.string().min(1),
  }),
]);

export async function POST(req: NextRequest) {
  const admin = await requireAdminSession();
  if (!admin || admin.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = contentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid content request" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  if (d.action === "ADD_GALLERY") {
    const img = await prisma.galleryImage.create({
      data: {
        title: d.title,
        category: d.category,
        imageUrl: d.imageUrl,
        altText: d.altText,
        caption: d.caption || null,
      },
    });
    return NextResponse.json({ ok: true, item: img });
  }

  if (d.action === "ADD_TESTIMONIAL") {
    const rev = await prisma.testimonial.create({
      data: {
        authorName: d.authorName,
        serviceLabel: d.serviceLabel,
        quote: d.quote,
        rating: d.rating,
        isSample: false,
        featured: true,
      },
    });
    return NextResponse.json({ ok: true, item: rev });
  }

  if (d.action === "ADD_FAQ") {
    const faq = await prisma.faq.create({
      data: {
        category: d.category,
        question: d.question,
        answer: d.answer,
      },
    });
    return NextResponse.json({ ok: true, item: faq });
  }

  if (d.action === "MARK_CONTACT_READ") {
    const msg = await prisma.contactMessage.update({
      where: { id: d.id },
      data: { status: "READ" },
    });
    return NextResponse.json({ ok: true, item: msg });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
