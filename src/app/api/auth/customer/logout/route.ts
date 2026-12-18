import { NextResponse } from "next/server";
import { revokeCurrentCustomerSession } from "@/lib/auth/customer-session";

export async function POST() {
  await revokeCurrentCustomerSession();
  return NextResponse.json({ ok: true });
}
