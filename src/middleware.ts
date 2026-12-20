import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isAdminRoute = createRouteMatcher(["/admin(.*)", "/api/admin(.*)"]);

function applySecurityHeaders(res: NextResponse) {
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return res;
}

const hasClerkKeys = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY
);

const withClerk = clerkMiddleware(async (auth, req) => {
  if (isAdminRoute(req)) {
    // Admin routes still verify owner email in AdminLayout & requireAdminSession()
    await auth();
  }
  return applySecurityHeaders(NextResponse.next());
});

export default function middleware(
  req: Parameters<typeof withClerk>[0],
  event: Parameters<typeof withClerk>[1]
) {
  if (!hasClerkKeys) {
    return applySecurityHeaders(NextResponse.next());
  }
  return withClerk(req, event);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
