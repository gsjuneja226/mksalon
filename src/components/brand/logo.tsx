"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Sparkle } from "./sparkle";

interface LogoProps {
  variant?: "default" | "light";
  showTagline?: boolean;
  href?: string;
  className?: string;
}

/**
 * MK Salon & Spa logo: renders /brand/logo.png with a bespoke fallback.
 */
export function Logo({
  variant = "default",
  showTagline = true,
  href = "/",
  className,
}: LogoProps) {
  const [imageError, setImageError] = React.useState(false);
  const isLight = variant === "light";

  const content = (
    <span className={cn("inline-flex items-center gap-2 sm:gap-3 group", className)}>
      {!imageError ? (
        <span
          className={cn(
            "relative h-9 w-9 sm:h-12 sm:w-12 shrink-0 overflow-hidden rounded-full flex items-center justify-center",
            isLight ? "bg-white/95 p-0.5" : "bg-transparent"
          )}
        >
          <Image
            src="/brand/logo.png"
            alt="MK Salon & Spa"
            width={48}
            height={48}
            className="h-9 w-9 sm:h-12 sm:w-12 object-contain"
            onError={() => setImageError(true)}
            priority
          />
        </span>
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            "relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full",
            isLight ? "bg-white/15 text-white ring-1 ring-white/25" : "bg-blush text-brand"
          )}
        >
          <span className="font-display text-lg font-semibold tracking-tight leading-none">
            MK
          </span>
          <Sparkle
            size={10}
            className={cn(
              "absolute -right-0.5 -top-0.5",
              isLight ? "text-blush" : "text-brand"
            )}
          />
        </span>
      )}

      <span className="flex flex-col">
        <span
          className={cn(
            "font-display text-xl font-semibold leading-tight tracking-tight",
            isLight ? "text-white" : "text-brand"
          )}
        >
          MK Salon &amp; Spa
        </span>
        {showTagline && (
          <span
            className={cn(
              "text-[11px] leading-tight tracking-wide",
              isLight ? "text-white/80" : "text-text-muted"
            )}
          >
            Brows · Lashes · Facials
          </span>
        )}
      </span>
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} className="inline-flex items-center focus-visible:rounded-xl">
      {content}
    </Link>
  );
}
