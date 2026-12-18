import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { SALON_CONFIG } from "@/lib/config/salon";
import { DEMO_SERVICES, MEMBERSHIP_PLANS } from "@/lib/data/demo-seed";
import { formatCurrency, formatDuration } from "@/lib/utils";

const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "model"]),
        text: z.string().trim().min(1).max(1000),
      })
    )
    .min(1)
    .max(20),
});

const OFF_TOPIC_REPLY =
  `I can only assist with MK Salon & Spa topics:\n` +
  `1. Services, durations & pricing\n` +
  `2. Memberships & combo packages\n` +
  `3. Hours, Pickerington location & walk-ins\n` +
  `4. Booking or managing appointments\n\n` +
  `Please ask a salon-related question or call ${SALON_CONFIG.phone.display}.`;

const SALON_KEYWORDS = [
  "mk", "salon", "spa", "mikky", "pickerington", "ohio", "columbus",
  "hour", "open", "close", "time", "today", "sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday",
  "location", "address", "map", "direction", "where", "phone", "call", "email", "contact", "parking", "wifi", "wheelchair",
  "book", "booking", "appointment", "reserve", "cancel", "reschedule", "walk", "walk-in", "pay", "payment", "card", "cash",
  "price", "cost", "how much", "service", "menu", "duration", "long",
  "member", "membership", "combo", "package", "plan",
  "brow", "eyebrow", "thread", "threading", "tint", "lamination", "henna", "lip", "chin", "forehead", "neck", "face", "side burn",
  "lash", "eyelash", "extension", "lift", "refill", "strip", "cluster",
  "facial", "hydra", "hydrafacial", "acne", "peel", "anti-age", "micro-needling", "microneedling", "dermaplane", "microderm", "microcurrent", "jelly",
  "wax", "waxing", "brazilian", "bikini", "arm", "leg", "butt", "back", "stomach", "chest", "nape", "ear", "nostril",
  "microblading", "permanent", "eyeliner", "lip blush", "touchup",
  "makeup", "bridal", "party",
  "massage", "head spa", "japanese", "hair", "haircut", "fade", "hairstyle",
  "hi", "hello", "hey", "thanks", "thank you",
];

function isSalonRelevant(text: string): boolean {
  const q = text.toLowerCase().trim();
  return SALON_KEYWORDS.some((kw) => q.includes(kw));
}

function buildSalonSystemPrompt(): string {
  const serviceLines = DEMO_SERVICES.map(
    (s) =>
      `- ${s.name} (${s.categoryName}): ${formatCurrency(s.priceCents)}, ${formatDuration(s.durationMinutes)}`
  ).join("\n");

  const membershipLines = MEMBERSHIP_PLANS.map(
    (m) =>
      `- ${m.name}: ${m.priceLabel} (${m.cadence}${m.savingNote ? `, ${m.savingNote}` : ""}) — includes ${m.includedServices.join(", ")}`
  ).join("\n");

  const hoursLines = SALON_CONFIG.weeklyHours
    .map((h) => `${h.day}: ${h.label}`)
    .join("\n");

  return [
    `You are the virtual concierge for ${SALON_CONFIG.name} in Pickerington, Ohio (owner: Mikky Kaur).`,
    `STRICT RULES:`,
    `1. ONLY answer questions about MK Salon & Spa (services, prices, durations, memberships, hours, location, policies, and booking).`,
    `2. If the user asks anything unrelated (coding, math, news, trivia, personal advice, etc.), reply ONLY with: "${OFF_TOPIC_REPLY}"`,
    `3. ALWAYS format your response in a clean, ordered way using numbered points (1., 2., 3.) on separate lines.`,
    `4. Never invent services or prices not listed below.`,
    `\nSalon Details:`,
    `Address: ${SALON_CONFIG.address.full}`,
    `Phone: ${SALON_CONFIG.phone.display} | Email: ${SALON_CONFIG.email.display}`,
    `Hours:\n${hoursLines}`,
    `Payments: ${SALON_CONFIG.policies.paymentNote} (Accepted: ${SALON_CONFIG.inSalonPayments}).`,
    `Booking: Online at /book (email 6-digit code verification) or walk-in Mon–Sat for threading/waxing (facials & makeup by appointment).`,
    `\nServices & Pricing:\n${serviceLines}`,
    `\nMemberships & Packages:\n${membershipLines}`,
  ].join("\n");
}

function buildOrderedFallbackReply(userText: string): string {
  const q = userText.toLowerCase().trim();

  if (/^(hi|hello|hey|thanks|thank you)\b/.test(q) && q.length < 25) {
    return (
      `Welcome to ${SALON_CONFIG.name}! How can I help you today?\n` +
      `1. Ask about services & prices\n` +
      `2. Check hours & Pickerington location\n` +
      `3. View memberships & combo packages\n` +
      `4. Book an appointment at /book`
    );
  }

  if (
    q.includes("hour") ||
    q.includes("open") ||
    q.includes("close") ||
    q.includes("location") ||
    q.includes("address") ||
    q.includes("where") ||
    q.includes("phone") ||
    q.includes("contact")
  ) {
    return (
      `MK Salon & Spa — Location & Hours:\n` +
      `1. Address: ${SALON_CONFIG.address.full}\n` +
      `2. Phone: ${SALON_CONFIG.phone.display} | Email: ${SALON_CONFIG.email.display}\n` +
      `3. Monday: 10:00 AM – 3:00 PM\n` +
      `4. Tue – Sat: 10:00 AM – 6:00 PM\n` +
      `5. Sunday: Closed`
    );
  }

  if (q.includes("member") || q.includes("combo") || q.includes("package") || q.includes("plan")) {
    const lines = MEMBERSHIP_PLANS.map(
      (m, idx) =>
        `${idx + 1}. ${m.name} — ${m.priceLabel} (${m.cadence}${m.savingNote ? `, ${m.savingNote}` : ""})`
    );
    return `Memberships & Packages:\n${lines.join("\n")}\n\nVisit /memberships or reserve in person at the salon.`;
  }

  if (q.includes("book") || q.includes("appointment") || q.includes("walk") || q.includes("pay")) {
    return (
      `How to Book at ${SALON_CONFIG.name}:\n` +
      `1. Go to /book and select your service(s).\n` +
      `2. Pick your preferred date and time.\n` +
      `3. Verify with a quick 6-digit email code.\n` +
      `4. Pay in person at the salon (Cash, Cards, or Checks). Walk-ins are welcome Mon–Sat!`
    );
  }

  const tokens = q.split(/\s+/).filter((t) => t.length > 2);
  const matches = DEMO_SERVICES.filter((s) => {
    const hay = `${s.name} ${s.categoryName}`.toLowerCase();
    return tokens.some((t) => hay.includes(t));
  }).slice(0, 6);

  if (matches.length > 0) {
    const list = matches
      .map(
        (s, idx) =>
          `${idx + 1}. ${s.name} — ${formatCurrency(s.priceCents)} (${formatDuration(s.durationMinutes)})`
      )
      .join("\n");
    return `Matching Services:\n${list}\n\nBook online at /book or call ${SALON_CONFIG.phone.display}.`;
  }

  return OFF_TOPIC_REPLY;
}

async function tryGemini(
  apiKey: string,
  messages: { role: "user" | "model"; text: string }[]
): Promise<string | null> {
  const models = ["gemini-2.5-flash", "gemini-2.0-flash"];
  const payload = JSON.stringify({
    systemInstruction: {
      parts: [{ text: buildSalonSystemPrompt() }],
    },
    contents: messages.map((m) => ({
      role: m.role,
      parts: [{ text: m.text }],
    })),
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 350,
    },
  });

  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
        }
      );

      if (!res.ok) continue;

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) return text;
    } catch {
      // try next model
    }
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = chatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid message." },
        { status: 400 }
      );
    }

    const lastUserMessage =
      [...parsed.data.messages].reverse().find((m) => m.role === "user")?.text || "";

    // Reject irrelevant / off-topic questions immediately
    if (!isSalonRelevant(lastUserMessage)) {
      return NextResponse.json({ reply: OFF_TOPIC_REPLY });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      const geminiReply = await tryGemini(apiKey, parsed.data.messages);
      if (geminiReply) {
        return NextResponse.json({ reply: geminiReply });
      }
    }

    return NextResponse.json({
      reply: buildOrderedFallbackReply(lastUserMessage),
    });
  } catch (err) {
    console.error("Chat API error:", err);
    return NextResponse.json({ reply: OFF_TOPIC_REPLY }, { status: 500 });
  }
}
