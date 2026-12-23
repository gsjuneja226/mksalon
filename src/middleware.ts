import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

function applySecurityHeaders(res: NextResponse) {
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return res;
}

const hasClerkKeys = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY
);

const withClerk = clerkMiddleware(async () => {
  return applySecurityHeaders(NextResponse.next());
});

function needsClerkMiddleware(pathname: string): boolean {
  return (
    pathname.startsWith("/book") ||
    pathname.startsWith("/account") ||
    pathname.startsWith("/api/bookings") ||
    pathname.startsWith("/api/account") ||
    pathname.startsWith("/api/waitlist") ||
    pathname.startsWith("/api/auth")
  );
}

export default function middleware(
  req: Parameters<typeof withClerk>[0],
  event: Parameters<typeof withClerk>[1]
) {
  if (!hasClerkKeys || !needsClerkMiddleware(req.nextUrl.pathname)) {
    return applySecurityHeaders(NextResponse.next());
  }
  return withClerk(req, event);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|images/|brand/|favicon.ico|icon.svg|.*\\.(?:jpg|jpeg|png|webp|svg|ico|mp4)$).*)",
  ],
};
