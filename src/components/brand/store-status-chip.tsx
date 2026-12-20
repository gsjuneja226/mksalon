"use client";

import * as React from "react";
import Link from "next/link";
import { getCurrentScheduleStatus } from "@/lib/config/salon";
import { cn } from "@/lib/utils";
import type { PublicStoreStatus, StoreStatusMode } from "@/lib/data/demo-seed";

function getToneClasses(mode: StoreStatusMode) {
  switch (mode) {
    case "OPEN":
      return {
        dot: "bg-success",
        pill: "border-border bg-surface-soft text-text",
        banner: "bg-surface-soft border-b border-border text-text",
      };
    case "BUSY":
      return {
        dot: "bg-warning",
        pill: "border-warning/35 bg-warning/10 text-text",
        banner: "bg-warning/10 border-b border-warning/25 text-text",
      };
    case "FULL":
    case "BOOKING_PAUSED":
      return {
        dot: "bg-warning",
        pill: "border-blush-deep bg-blush/70 text-brand",
        banner: "bg-blush/80 border-b border-blush-deep text-brand",
      };
    case "CLOSED_NOW":
    case "CLOSED_TODAY":
    case "CLOSED_RANGE":
      return {
        dot: "bg-danger",
        pill: "border-danger/30 bg-danger/10 text-text",
        banner: "bg-danger/10 border-b border-danger/25 text-text",
      };
  }
}

export function StoreStatusChip({
  status,
  className,
}: {
  status: PublicStoreStatus;
  className?: string;
}) {
  const isScheduleDriven =
    (status.mode === "OPEN" && !(status.occupiedSlots && status.occupiedSlots > 0)) ||
    (status.mode === "CLOSED_NOW" && !status.reopensAtLabel);

  const [liveSchedule, setLiveSchedule] = React.useState<{
    isOpen: boolean;
    headline: string;
  } | null>(null);

  React.useEffect(() => {
    if (!isScheduleDriven) return;
    const update = () => setLiveSchedule(getCurrentScheduleStatus());
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [isScheduleDriven]);

  const effectiveMode: StoreStatusMode =
    isScheduleDriven && liveSchedule
      ? liveSchedule.isOpen
        ? "OPEN"
        : "CLOSED_NOW"
      : status.mode;
  const effectiveHeadline =
    isScheduleDriven && liveSchedule ? liveSchedule.headline : status.headline;

  const tone = getToneClasses(effectiveMode);

  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
        tone.pill,
        className
      )}
      role="status"
      aria-live="polite"
    >
      <span
        className={cn("h-2 w-2 rounded-full shrink-0", tone.dot)}
        aria-hidden="true"
      />
      <span>{effectiveHeadline}</span>
    </div>
  );
}

export function StoreStatusBanner({
  status,
}: {
  status: PublicStoreStatus;
}) {
  if (status.mode === "OPEN" && !status.detail) {
    return null;
  }

  // Only show the top site-wide banner when status is non-normal (BUSY, FULL, PAUSED, CLOSED)
  if (status.mode === "OPEN") {
    return null;
  }

  const tone = getToneClasses(status.mode);

  return (
    <div className={cn("w-full px-4 py-2 text-center text-xs sm:text-sm", tone.banner)}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-2 font-medium">
          <span className={cn("h-2 w-2 rounded-full", tone.dot)} aria-hidden="true" />
          {status.headline}
        </span>
        {status.detail && <span className="opacity-85">{status.detail}</span>}
        {status.reopensAtLabel && (
          <span className="opacity-85">· {status.reopensAtLabel}</span>
        )}
        <Link
          href="/book"
          className="font-medium underline underline-offset-4 hover:opacity-80"
        >
          Check availability
        </Link>
      </div>
    </div>
  );
}
