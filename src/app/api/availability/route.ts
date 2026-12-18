import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDayAvailabilityFromDb } from "@/lib/availability/loader";

const querySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format YYYY-MM-DD"),
  serviceIds: z.string().min(1, "At least one serviceId is required"),
  staffId: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const parsed = querySchema.safeParse({
      date: searchParams.get("date"),
      serviceIds: searchParams.get("serviceIds"),
      staffId: searchParams.get("staffId") || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid query parameters" },
        { status: 400 }
      );
    }

    const serviceIds = parsed.data.serviceIds
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const result = await getDayAvailabilityFromDb({
      dateStr: parsed.data.date,
      serviceIds,
      staffId: parsed.data.staffId || null,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("Availability API error:", err);
    return NextResponse.json(
      { error: "Unable to compute availability right now." },
      { status: 500 }
    );
  }
}
