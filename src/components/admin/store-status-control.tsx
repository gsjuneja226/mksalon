"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { StoreStatusMode } from "@/lib/data/demo-seed";

export function StoreStatusControl({
  initialMode,
}: {
  initialMode: StoreStatusMode;
}) {
  const router = useRouter();
  const [mode, setMode] = React.useState<StoreStatusMode>(initialMode);
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ text: string; isError?: boolean } | null>(null);

  const isBookingPaused = mode === "BOOKING_PAUSED";

  async function toggleBookings() {
    const targetMode: StoreStatusMode = isBookingPaused ? "OPEN" : "BOOKING_PAUSED";
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/store-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: targetMode }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setFeedback({ text: data.error || "Could not update status.", isError: true });
        return;
      }
      setMode(targetMode);
      setFeedback({
        text:
          targetMode === "BOOKING_PAUSED"
            ? "Online bookings paused."
            : "Online bookings resumed.",
      });
      router.refresh();
    } catch {
      setFeedback({ text: "Network error. Please try again.", isError: true });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card tone="white" className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-medium text-brand">
            Online bookings
          </h2>
          <p className="text-xs text-text-muted">
            {isBookingPaused
              ? "Paused — customers cannot submit new requests right now."
              : "Open — accepting new booking requests."}
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
          {feedback && (
            <span
              className={`text-xs font-medium ${
                feedback.isError ? "text-danger" : "text-success"
              }`}
            >
              {feedback.text}
            </span>
          )}
          <Button
            type="button"
            size="sm"
            variant={isBookingPaused ? "primary" : "destructive"}
            disabled={saving}
            onClick={() => void toggleBookings()}
            className="h-10 w-full sm:h-9 sm:w-auto"
          >
            {saving
              ? "Saving..."
              : isBookingPaused
                ? "Resume online bookings"
                : "Stop new bookings"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
