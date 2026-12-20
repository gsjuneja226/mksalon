"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Calendar,
  ClipboardList,
  Clock,
  Scissors,
  Users,
  MessageSquare,
  Settings,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/logo";

const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, ownerOnly: false },
  { href: "/admin/calendar", label: "Calendar", icon: Calendar, ownerOnly: false },
  { href: "/admin/appointments", label: "Appointments", icon: ClipboardList, ownerOnly: false },
  { href: "/admin/availability", label: "Availability & Blocks", icon: Clock, ownerOnly: true },
  { href: "/admin/catalog", label: "Services & Staff", icon: Scissors, ownerOnly: true },
  { href: "/admin/customers", label: "Customers CRM", icon: Users, ownerOnly: true },
  { href: "/admin/content", label: "Gallery & Content", icon: MessageSquare, ownerOnly: true },
  { href: "/admin/settings", label: "Settings & Logs", icon: Settings, ownerOnly: true },
];

export function AdminShell({
  user,
  children,
}: {
  user: { name: string; email: string; role: "OWNER" | "STAFF" };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const visibleNav = ADMIN_NAV.filter(
    (item) => !item.ownerOnly || user.role === "OWNER"
  );

  return (
    <div className="min-h-screen bg-surface-soft lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="border-b border-border bg-background p-5 lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between lg:block">
          <Logo href="/admin" showTagline={false} />
          <p className="mt-1 hidden text-xs text-text-muted lg:block">
            {user.name} · {user.role}
          </p>
        </div>

        <nav aria-label="Admin navigation" className="mt-6 flex flex-wrap gap-1.5 lg:flex-col">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-brand text-white"
                    : "text-text-muted hover:bg-blush/50 hover:text-brand"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-8 hidden border-t border-border pt-4 lg:flex lg:flex-col lg:gap-2">
          <button
            type="button"
            onClick={async () => {
              await fetch("/api/admin/logout", { method: "POST" });
              router.refresh();
            }}
            className="inline-flex items-center gap-2 text-xs font-medium text-brand hover:underline cursor-pointer text-left"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign out (Owner)</span>
          </button>
          <Link
            href="/"
            className="text-xs font-medium text-text-muted hover:text-text"
          >
            ← Back to public site
          </Link>
        </div>
      </aside>

      <div className="p-4 sm:p-6 lg:p-10">{children}</div>
    </div>
  );
}
