"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, formatCurrency, formatDuration } from "@/lib/utils";
import type { AvailableSlot, DayAvailabilityResult } from "@/lib/availability/engine";

interface ManageBookingProps {
  booking: {
    id: string;
    reference: string;
    status: string;
    startTime: string;
    endTime: string;
    proposedStartTime: string | null;
    totalDurationMinutes: number;
    totalPriceCents: number;
    rescheduleCount: number;
    staffName: string | null;
    serviceIds: string[];
    servicesLabel: string;
  };
  token?: string;
}

export function ManageBookingClient({ booking, token }: ManageBookingProps) {
  const router = useRouter();
  const [status, setStatus] = React.useState(booking.status);
  const [rescheduleOpen, setRescheduleOpen] = React.useState(false);
  const [dateStr, setDateStr] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [slots, setSlots] = React.useState<AvailableSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = React.useState<AvailableSlot | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [error, setError] = React.useState("");

  async function loadSlots(targetDate: string) {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      date: targetDate,
      serviceIds: booking.serviceIds.join(","),
    });
    const res = await fetch(`/api/availability?${params.toString()}`);
    const data = (await res.json()) as DayAvailabilityResult;
    setSlots(data.slots || []);
    setSelectedSlot(null);
    setLoading(false);
  }

  async function handleCancel() {
    setLoading(true);
    setError("");
    const res = await fetch(`/api/bookings/${booking.id}/manage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CANCEL", token }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string; lateCancel?: boolean };
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Unable to cancel booking.");
      return;
    }
    setStatus("CANCELLED_BY_CUSTOMER");
    setMessage(
      data.lateCancel
        ? "Appointment cancelled (noted as a late cancellation within 24 hours)."
        : "Your appointment has been cancelled."
    );
    router.refresh();
  }

  async function handleReschedule() {
    if (!selectedSlot) return;
    setLoading(true);
    setError("");
    const res = await fetch(`/api/bookings/${booking.id}/manage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RESCHEDULE",
        startTimeIso: selectedSlot.startTimeIso,
        token,
      }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Unable to reschedule.");
      return;
    }
    setRescheduleOpen(false);
    setStatus("CONFIRMED");
    setMessage("Your appointment has been rescheduled.");
    router.refresh();
  }

  async function handleAcceptProposal() {
    setLoading(true);
    const res = await fetch(`/api/bookings/${booking.id}/manage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "ACCEPT_PROPOSAL", token }),
    });
    setLoading(false);
    if (res.ok) {
      setStatus("CONFIRMED");
      setMessage("Proposed time accepted and confirmed.");
      router.refresh();
    }
  }

  const isCancelled = status.startsWith("CANCELLED") || status === "DECLINED" || status === "EXPIRED";

  return (
    <Card tone="white" className="mx-auto max-w-2xl p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-mono text-text-muted">{booking.reference}</p>
          <h1 className="font-display text-3xl font-medium text-brand sm:text-4xl">
            {booking.servicesLabel}
          </h1>
        </div>
        <Badge variant={status === "CONFIRMED" ? "success" : isCancelled ? "danger" : "warning"}>
          {status.replace(/_/g, " ")}
        </Badge>
      </div>

      <div className="rounded-2xl bg-surface-soft p-5 text-sm space-y-1.5">
        <p className="font-medium text-text">
          {new Date(booking.startTime).toLocaleString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
        </p>
        <p className="text-text-muted">
          {formatDuration(booking.totalDurationMinutes)} · {formatCurrency(booking.totalPriceCents)} (paid in salon)
          {booking.staffName ? ` · with ${booking.staffName}` : ""}
        </p>
      </div>

      {status === "RESCHEDULE_PROPOSED" && booking.proposedStartTime && (
        <div className="rounded-2xl border border-blush-deep bg-blush/60 p-5 space-y-3">
          <p className="text-sm font-medium text-brand">
            The salon proposed a new time:{" "}
            {new Date(booking.proposedStartTime).toLocaleString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}
          </p>
          <Button type="button" variant="primary" size="sm" onClick={handleAcceptProposal} disabled={loading}>
            Accept proposed time
          </Button>
        </div>
      )}

      {message && <p className="text-sm font-medium text-success">{message}</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {!isCancelled && (
        <div className="flex flex-wrap gap-3">
          <a
            href={`/api/bookings/${booking.id}/ics`}
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
          >
            Add to calendar (.ics)
          </a>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              const next = !rescheduleOpen;
              setRescheduleOpen(next);
              if (next) void loadSlots(dateStr);
            }}
          >
            Reschedule
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-danger hover:bg-danger/10"
            disabled={loading}
            onClick={handleCancel}
          >
            Cancel appointment
          </Button>
        </div>
      )}

      {rescheduleOpen && !isCancelled && (
        <div className="space-y-4 border-t border-border pt-5">
          <div className="max-w-xs space-y-1.5">
            <Label htmlFor="resched-date">Choose a new date</Label>
            <Input
              id="resched-date"
              type="date"
              value={dateStr}
              onChange={(e) => {
                setDateStr(e.target.value);
                void loadSlots(e.target.value);
              }}
            />
          </div>
          {loading ? (
            <p className="text-xs text-text-muted">Loading times...</p>
          ) : slots.length === 0 ? (
            <p className="text-xs text-text-muted">No open slots on this date.</p>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {slots.map((s) => (
                <button
                  key={s.startTimeIso}
                  type="button"
                  onClick={() => setSelectedSlot(s)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer",
                    selectedSlot?.startTimeIso === s.startTimeIso
                      ? "border-brand bg-brand text-white"
                      : "border-border bg-background text-brand"
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
          {selectedSlot && (
            <Button type="button" variant="primary" size="sm" onClick={handleReschedule} disabled={loading}>
              Confirm new time ({selectedSlot.label})
            </Button>
          )}
        </div>
      )}

      <div className="pt-2 border-t border-border">
        <Link href="/account" className="text-xs font-medium text-brand hover:underline">
          Return to My Account
        </Link>
      </div>
    </Card>
  );
}
