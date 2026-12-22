"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/logo";
import { StoreStatusChip } from "@/components/brand/store-status-chip";
import { buttonVariants } from "@/components/ui/button";
import type { PublicStoreStatus } from "@/lib/data/demo-seed";

const NAV_LINKS = [
  { href: "/services", label: "Services" },
  { href: "/memberships", label: "Memberships" },
  { href: "/gallery", label: "Gallery" },
  { href: "/about", label: "About" },
  { href: "/reviews", label: "Reviews" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader({ status }: { status: PublicStoreStatus }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 sm:h-20 max-w-6xl items-center justify-between gap-2 px-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-soft text-text transition-colors hover:bg-blush/50 lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <Logo showTagline={false} />
        </div>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 lg:flex"
        >
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "text-sm font-medium transition-colors hover:text-brand",
                  active ? "text-brand underline underline-offset-8 decoration-blush-deep decoration-2" : "text-text-muted"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <div className="hidden md:block">
            <StoreStatusChip status={status} />
          </div>

          <Link
            href="/account"
            className="hidden text-sm font-medium text-text-muted transition-colors hover:text-brand sm:inline-block"
          >
            Account
          </Link>

          <Link
            href="/book"
            className={cn(buttonVariants({ variant: "primary", size: "sm" }), "px-5")}
          >
            Book now
          </Link>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-border bg-background px-4 py-5 lg:hidden">
          <div className="mb-4">
            <StoreStatusChip status={status} />
          </div>
          <nav aria-label="Mobile navigation" className="flex flex-col gap-3">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-xl px-3 py-2 text-base font-medium text-text hover:bg-surface-soft hover:text-brand"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/account"
              className="rounded-xl px-3 py-2 text-base font-medium text-text hover:bg-surface-soft hover:text-brand"
            >
              My account
            </Link>
            <Link
              href="/faq"
              className="rounded-xl px-3 py-2 text-base font-medium text-text hover:bg-surface-soft hover:text-brand"
            >
              FAQ &amp; policies
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
