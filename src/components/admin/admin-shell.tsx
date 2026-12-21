"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, ClipboardList, CalendarClock, LogOut } from "lucide-react";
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
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, badge: 0, badgeTone: "warning" as const },
    {
      href: "/admin/upcoming",
      label: "Upcoming",
      icon: CalendarClock,
      badge: upcomingCount,
      badgeTone: "success" as const,
    },
    {
      href: "/admin/appointments",
      label: "Manage Appointments",
      icon: ClipboardList,
      badge: pendingCount,
      badgeTone: "warning" as const,
    },
  ];

  return (
    <div className="min-h-screen bg-surface-soft lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="border-b border-border bg-background p-4 sm:p-5 lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 lg:block">
          <div>
            <Logo href="/admin" showTagline={false} />
            <p className="mt-0.5 text-[11px] text-text-muted sm:text-xs">
              {user.name} · {user.role}
            </p>
          </div>

          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-soft px-3 py-1.5 text-xs font-medium text-brand hover:bg-blush/50 cursor-pointer lg:hidden"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loggingOut ? "Exiting..." : "Sign out"}</span>
          </button>
        </div>

        <nav aria-label="Admin navigation" className="mt-4 flex flex-wrap gap-2 lg:mt-6 lg:flex-col lg:gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2 text-sm font-medium transition-colors lg:py-2.5",
                  active
                    ? "bg-brand text-white"
                    : "border border-border bg-surface-soft text-text-muted hover:bg-blush/50 hover:text-brand lg:border-0 lg:bg-transparent"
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

      <div className="min-w-0 p-4 sm:p-6 lg:p-10">{children}</div>
    </div>
  );
}
