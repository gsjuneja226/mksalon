"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { StoreStatusMode } from "@/lib/data/demo-seed";

const STATUS_OPTIONS: { mode: StoreStatusMode; label: string }[] = [
  { mode: "OPEN", label: "Open" },
  { mode: "BUSY", label: "Busy (+wait)" },
  { mode: "FULL", label: "Full today" },
  { mode: "BOOKING_PAUSED", label: "Booking paused" },
  { mode: "CLOSED_NOW", label: "Closed now" },
  { mode: "CLOSED_TODAY", label: "Closed today" },
  { mode: "CLOSED_RANGE", label: "Closed range" },
];

export interface ActiveWalkInHold {
  id: string;
  customerName: string;
  estimatedWaitMinutes: number;
  endsAtIso: string;
}

export function StoreStatusControl({
  initialMode,
  initialMessage,
  initialWaitMinutes,
  initialOccupiedSlots = 0,
  onlineInUseNow = 0,
  initialWalkIns = [],
}: {
  initialMode: StoreStatusMode;
  initialMessage: string | null;
  initialWaitMinutes: number | null;
  initialOccupiedSlots?: number;
  onlineInUseNow?: number;
  initialWalkIns?: ActiveWalkInHold[];
}) {
  const router = useRouter();
  const [mode, setMode] = React.useState<StoreStatusMode>(initialMode);
  const [occupiedSlots, setOccupiedSlots] = React.useState<number>(initialOccupiedSlots);
  const [activeWalkIns, setActiveWalkIns] = React.useState<ActiveWalkInHold[]>(initialWalkIns);
  const [message, setMessage] = React.useState(initialMessage || "");
  const [waitMinutes, setWaitMinutes] = React.useState(
    initialWaitMinutes ? String(initialWaitMinutes) : "30"
  );
  const [autoRevertMinutes, setAutoRevertMinutes] = React.useState("");
  const [holidayDate, setHolidayDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [holidayName, setHolidayName] = React.useState("Closed for Holiday");
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState("");
  const [conflicts, setConflicts] = React.useState<
    { id: string; reference: string; customerName: string; startTime: string }[]
  >([]);

  async function applyStatus(
    targetMode: StoreStatusMode,
    conflictAction?: "KEEP" | "CANCEL_NOTIFY",
    nextOccupied?: number
  ) {
    setSaving(true);
    setFeedback("");
    const slotsToSave = nextOccupied ?? occupiedSlots;
    const res = await fetch("/api/admin/store-status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: targetMode,
        occupiedSlots: slotsToSave,
        message: message.trim() || null,
        waitMinutes:
          targetMode === "BUSY" || targetMode === "FULL"
            ? Number(waitMinutes) || 30
            : null,
        autoRevertMinutes: autoRevertMinutes ? Number(autoRevertMinutes) : null,
        conflictAction,
      }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      affectedBookings?: {
        id: string;
        reference: string;
        customerName: string;
        startTime: string;
      }[];
    };
    setSaving(false);

    if (!res.ok) {
      setFeedback(data.error || "Could not update status.");
      return;
    }

    setMode(targetMode);
    if (nextOccupied !== undefined) {
      setOccupiedSlots(nextOccupied);
    }
    if (!conflictAction && data.affectedBookings && data.affectedBookings.length > 0) {
      setConflicts(data.affectedBookings);
    } else {
      setConflicts([]);
    }
    setFeedback(
      nextOccupied !== undefined
        ? `Live stations updated: ${nextOccupied} full · ${4 - nextOccupied} empty.`
        : `Store status updated to ${targetMode.replace(/_/g, " ")}.`
    );
    router.refresh();
  }

  async function handleDeclareHoliday() {
    if (!holidayDate) return;
    setSaving(true);
    setFeedback("");
    const res = await fetch("/api/admin/availability", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "DECLARE_HOLIDAY",
        dateStr: holidayDate,
        name: holidayName.trim() || "Closed for Holiday",
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      affectedBookingsCount?: number;
    };
    setSaving(false);
    if (!res.ok) {
      setFeedback(data.error || "Could not declare holiday.");
      return;
    }
    const extra =
      data.affectedBookingsCount && data.affectedBookingsCount > 0
        ? ` Warning: ${data.affectedBookingsCount} existing booking(s) on this date.`
        : "";
    setFeedback(
      `Holiday declared for ${holidayDate} (${holidayName.trim() || "Closed"}).${extra}`
    );
    router.refresh();
  }

  async function handleAddTimedWalkIn(minutes: 15 | 30 | 60, label: string) {
    setSaving(true);
    setFeedback("");
    const res = await fetch("/api/admin/walkins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ADD",
        customerName: `Walk-in (${label})`,
        estimatedWaitMinutes: minutes,
      }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      entry?: { id: string; customerName: string; estimatedWaitMinutes: number; createdAt: string };
    };
    setSaving(false);
    if (!res.ok || !data.entry) {
      setFeedback("Could not add walk-in hold.");
      return;
    }
    const endsAtIso = new Date(
      new Date(data.entry.createdAt).getTime() + data.entry.estimatedWaitMinutes * 60 * 1000
    ).toISOString();
    setActiveWalkIns((prev) => [
      ...prev,
      {
        id: data.entry!.id,
        customerName: data.entry!.customerName,
        estimatedWaitMinutes: data.entry!.estimatedWaitMinutes,
        endsAtIso,
      },
    ]);
    setFeedback(`Reserved 1 station for ${minutes} min.`);
    router.refresh();
  }

  async function handleEndWalkIn(id: string) {
    setSaving(true);
    setFeedback("");
    const res = await fetch("/api/admin/walkins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "STATUS",
        id,
        status: "SERVED",
      }),
    });
    setSaving(false);
    if (res.ok) {
      setActiveWalkIns((prev) => prev.filter((w) => w.id !== id));
      setFeedback("Walk-in station freed.");
      router.refresh();
    }
  }

  const totalInUseNow = Math.min(4, onlineInUseNow + activeWalkIns.length);
  const freeStationsNow = Math.max(0, 4 - totalInUseNow);
  const isBookingPaused = mode === "BOOKING_PAUSED";

  return (
    <Card tone="white" className="p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-medium text-brand">
            Live studio &amp; station control
          </h2>
          <p className="text-xs text-text-muted">
            4 total chairs · Updates /book and live status across the site immediately.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {feedback && <span className="text-xs font-medium text-success">{feedback}</span>}
          <Button
            type="button"
            size="sm"
            variant={isBookingPaused ? "primary" : "destructive"}
            disabled={saving}
            onClick={() => applyStatus(isBookingPaused ? "OPEN" : "BOOKING_PAUSED")}
          >
            {isBookingPaused ? "Resume online bookings" : "Stop new bookings"}
          </Button>
        </div>
      </div>

      {/* Live Timed 4-Station Occupancy Bar */}
      <div className="rounded-2xl border border-border bg-surface-soft p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-brand">
            Right now: {onlineInUseNow} Booked + {activeWalkIns.length} Walk-in ={" "}
            {totalInUseNow} / 4 In Use · {freeStationsNow} Free
          </p>
          <span className="text-[11px] text-text-muted">
            Walk-in holds auto-expire when finished
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={saving || totalInUseNow >= 4}
            onClick={() => void handleAddTimedWalkIn(15, "15m")}
          >
            +1 Walk-in · 15m
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={saving || totalInUseNow >= 4}
            onClick={() => void handleAddTimedWalkIn(30, "30m")}
          >
            +1 Walk-in · 30m
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={saving || totalInUseNow >= 4}
            onClick={() => void handleAddTimedWalkIn(60, "60m")}
          >
            +1 Walk-in · 60m
          </Button>
        </div>

        {activeWalkIns.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {activeWalkIns.map((w) => (
              <div
                key={w.id}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-3 py-1 text-xs"
              >
                <span className="font-medium text-brand">{w.customerName}</span>
                <span className="text-text-muted">
                  until{" "}
                  {new Date(w.endsAtIso).toLocaleTimeString("en-US", {
                    timeZone: "America/New_York",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleEndWalkIn(w.id)}
                  className="font-medium text-danger hover:underline cursor-pointer"
                >
                  End early
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* One-tap Declare Holiday */}
      <div className="rounded-2xl border border-border bg-surface-soft p-4">
        <p className="text-xs font-semibold text-brand mb-2.5">Declare Holiday</p>
        <div className="flex flex-wrap items-end gap-2.5">
          <div className="space-y-1">
            <Label htmlFor="holiday-date" className="text-xs">Date</Label>
            <Input
              id="holiday-date"
              type="date"
              value={holidayDate}
              onChange={(e) => setHolidayDate(e.target.value)}
              className="h-9"
            />
          </div>
          <div className="flex-1 min-w-[160px] space-y-1">
            <Label htmlFor="holiday-name" className="text-xs">Holiday label</Label>
            <Input
              id="holiday-name"
              value={holidayName}
              onChange={(e) => setHolidayName(e.target.value)}
              placeholder="Closed for Holiday"
              className="h-9"
            />
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={saving || !holidayDate}
            onClick={handleDeclareHoliday}
          >
            Declare Holiday
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((opt) => (
          <button
            key={opt.mode}
            type="button"
            disabled={saving}
            onClick={() => applyStatus(opt.mode)}
            className={cn(
              "rounded-full border px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              mode === opt.mode
                ? "border-brand bg-brand text-white"
                : "border-border bg-surface-soft text-text hover:bg-blush/60"
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="status-msg">Public message (optional)</Label>
          <Input
            id="status-msg"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="e.g., Walk-ins welcome · ~30 min wait"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="wait-min">Wait (min)</Label>
            <Input
              id="wait-min"
              type="number"
              min={0}
              max={240}
              value={waitMinutes}
              onChange={(e) => setWaitMinutes(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="revert-min">Auto-revert (min)</Label>
            <Input
              id="revert-min"
              type="number"
              min={5}
              placeholder="Optional"
              value={autoRevertMinutes}
              onChange={(e) => setAutoRevertMinutes(e.target.value)}
            />
          </div>
        </div>
      </div>

      {conflicts.length > 0 && (
        <div className="rounded-2xl border border-warning/40 bg-warning/10 p-4 space-y-3">
          <p className="text-sm font-medium text-text">
            {conflicts.length} existing booking(s) fall within this closure/full window:
          </p>
          <ul className="space-y-1 text-xs text-text-muted">
            {conflicts.map((c) => (
              <li key={c.id}>
                {c.reference} · {c.customerName} ·{" "}
                {new Date(c.startTime).toLocaleTimeString("en-US", {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setConflicts([])}
            >
              Keep existing bookings
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => applyStatus(mode, "CANCEL_NOTIFY")}
            >
              Cancel &amp; notify customers
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
