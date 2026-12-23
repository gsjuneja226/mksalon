"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  CalendarClock,
  Users,
  LogOut,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/logo";

export function AdminShell({
  user,
  pendingCount = 0,
  upcomingCount = 0,
  children,
}: {
  user: { name: string; email: string; role: "OWNER" | "STAFF" };
  pendingCount?: number;
  upcomingCount?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = React.useState(false);

  async function handleSignOut() {
    setLoggingOut(true);
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => {});
    router.refresh();
  }

  const navItems = [
    {
      href: "/admin",
      label: "Dashboard",
      shortLabel: "Dashboard",
      icon: LayoutDashboard,
      badge: 0,
      badgeTone: "warning" as const,
    },
    {
      href: "/admin/upcoming",
      label: "Upcoming",
      shortLabel: "Upcoming",
      icon: CalendarClock,
      badge: upcomingCount,
      badgeTone: "success" as const,
    },
    {
      href: "/admin/appointments",
      label: "Manage Appointments",
      shortLabel: "Bookings",
      icon: ClipboardList,
      badge: pendingCount,
      badgeTone: "warning" as const,
    },
    {
      href: "/admin/customers",
      label: "Customer CRM",
      shortLabel: "Customers",
      icon: Users,
      badge: 0,
      badgeTone: "warning" as const,
    },
  ];

  return (
    <div className="min-h-screen bg-surface-soft lg:grid lg:grid-cols-[260px_1fr]">
      {/* Compact top bar on mobile, full sidebar on desktop */}
      <aside className="sticky top-0 z-30 border-b border-border bg-background/95 px-4 py-3 backdrop-blur-md lg:static lg:border-r lg:border-b-0 lg:p-5">
        <div className="flex items-center justify-between gap-2 lg:block">
          <div>
            <Logo href="/admin" showTagline={false} />
            <p className="hidden text-xs text-text-muted lg:mt-1 lg:block">
              {user.name} · {user.role}
            </p>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-soft px-2.5 py-1.5 text-[11px] font-medium text-text-muted hover:text-brand"
            >
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
              <span>Site</span>
            </Link>
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-soft px-2.5 py-1.5 text-[11px] font-medium text-brand hover:bg-blush/50 cursor-pointer"
            >
              <LogOut className="h-3 w-3" aria-hidden="true" />
              <span>{loggingOut ? "..." : "Sign out"}</span>
            </button>
          </div>
        </div>

        {/* Desktop sidebar nav */}
        <nav
          aria-label="Admin navigation"
          className="mt-6 hidden flex-col gap-1.5 lg:flex"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-brand text-white"
                    : "text-text-muted hover:bg-blush/50 hover:text-brand"
                )}
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.badge > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      active
                        ? "bg-white text-brand"
                        : item.badgeTone === "success"
                          ? "bg-success/15 text-success"
                          : "bg-warning/20 text-text"
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mt-8 hidden border-t border-border pt-4 lg:flex lg:flex-col lg:gap-2.5">
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-2 text-xs font-medium text-brand hover:underline cursor-pointer text-left"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loggingOut ? "Signing out..." : "Sign out (Owner)"}</span>
          </button>
          <Link
            href="/"
            className="text-xs font-medium text-text-muted hover:text-text"
          >
            ← Back to public site
          </Link>
        </div>
      </aside>

      {/* Main admin content with bottom padding for mobile tab bar */}
      <div className="min-w-0 p-3.5 pb-24 sm:p-6 sm:pb-24 lg:p-10 lg:pb-10">
        {children}
      </div>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Mobile admin navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-2 py-1.5 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="relative flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium"
              >
                <span
                  className={cn(
                    "relative flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                    active ? "bg-brand text-white" : "text-text-muted"
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.badge > 0 && (
                    <span
                      className={cn(
                        "absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold",
                        item.badgeTone === "success"
                          ? "bg-success text-white"
                          : "bg-warning text-white"
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </span>
                <span className={active ? "text-brand font-semibold" : "text-text-muted"}>
                  {item.shortLabel}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
