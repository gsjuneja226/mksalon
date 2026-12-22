"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Scissors, CalendarPlus, Images, User } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/services", label: "Services", icon: Scissors },
  { href: "/book", label: "Book", icon: CalendarPlus },
  { href: "/gallery", label: "Gallery", icon: Images },
  { href: "/account", label: "Account", icon: User },
];

export function MobileStickyBar() {
  const pathname = usePathname();

  if (pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <nav
      aria-label="Mobile navigation bar"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-2 py-1.5 backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-center gap-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.href === "/"
              ? pathname === "/"
              : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className="flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium"
            >
              <span
                className={cn(
                  "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                  active ? "bg-surface-soft text-brand" : "text-text-muted"
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className={cn(active ? "font-semibold text-text" : "text-text-muted")}>
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
