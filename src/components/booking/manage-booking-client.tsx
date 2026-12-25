"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn, formatCurrency, formatDuration } from "@/lib/utils";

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
  const [loading, setLoading] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [error] = React.useState("");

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
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3">
            <a
              href={`/api/bookings/${booking.id}/ics`}
              className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
            >
              Add to calendar (.ics)
            </a>
          </div>
          <p className="text-xs text-text-muted">
            Booking requests are confirmed by the salon. To request any change, please call us at +1 (614) 825-2255.
          </p>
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
