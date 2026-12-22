"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Phone, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CustomerHistoryModal } from "@/components/admin/customer-history-modal";
import { formatCurrency } from "@/lib/utils";

export interface PendingBookingSummary {
  id: string;
  reference: string;
  startTimeIso: string;
  endTimeIso: string;
  totalDurationMinutes: number;
  totalPriceCents: number;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  servicesLabel: string;
  notes: string | null;
}

export function PendingRequestsPanel({
  initialItems,
}: {
  initialItems: PendingBookingSummary[];
}) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [decliningId, setDecliningId] = React.useState<string | null>(null);
  const [declineReason, setDeclineReason] = React.useState("");
  const [selectedCustomerId, setSelectedCustomerId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ text: string; isError?: boolean } | null>(null);

  async function act(id: string, action: "APPROVE" | "DECLINE", reason?: string) {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/bookings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        emailSent?: boolean | null;
      };
      if (!res.ok) {
        setFeedback({ text: data.error || "Action failed. Please refresh.", isError: true });
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== id));
      setDecliningId(null);
      setDeclineReason("");
      const emailNote =
        data.emailSent === true
          ? " Customer emailed."
          : data.emailSent === false
            ? " (Email not sent — check Gmail App Password in Vercel.)"
            : "";
      setFeedback({
        text: `${action === "APPROVE" ? "Booking approved!" : "Request declined."}${emailNote}`,
      });
      router.refresh();
    } catch {
      setFeedback({ text: "Network error. Please try again.", isError: true });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card tone="white" className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-2xl font-medium text-brand">
            Pending requests
          </h2>
          <Badge variant={items.length > 0 ? "warning" : "default"}>
            {items.length}
          </Badge>
        </div>
        {feedback && (
          <p
            role="status"
            className={`text-xs font-medium ${
              feedback.isError ? "text-danger" : "text-success"
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-text-muted">
          All caught up — no pending appointment requests right now.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-warning/35 bg-warning/5 p-4 space-y-3"
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCustomerId(item.customerId)}
                      className="font-semibold text-brand underline decoration-border underline-offset-4 hover:decoration-brand cursor-pointer"
                    >
                      {item.customerName}
                    </button>
                    <span className="text-[11px] font-mono text-text-muted">{item.reference}</span>
                  </div>
                  <p className="text-sm text-text">{item.servicesLabel}</p>
                  <p className="text-xs text-text-muted">
                    {new Date(item.startTimeIso).toLocaleDateString("en-US", {
                      timeZone: "America/New_York",
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}{" "}
                    ·{" "}
                    {new Date(item.startTimeIso).toLocaleTimeString("en-US", {
                      timeZone: "America/New_York",
                      hour: "numeric",
                      minute: "2-digit",
                    })}{" "}
                    –{" "}
                    {new Date(item.endTimeIso).toLocaleTimeString("en-US", {
                      timeZone: "America/New_York",
                      hour: "numeric",
                      minute: "2-digit",
                    })}{" "}
                    ({item.totalDurationMinutes} min) · {formatCurrency(item.totalPriceCents)}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs">
                    <span className="text-text-muted">{item.customerEmail}</span>
                    {item.customerPhone && (
                      <a
                        href={`tel:${item.customerPhone.replace(/[^\d+]/g, "")}`}
                        className="inline-flex items-center gap-1 font-medium text-brand underline underline-offset-2"
                      >
                        <Phone className="h-3 w-3" aria-hidden="true" />
                        {item.customerPhone}
                      </a>
                    )}
                  </div>
                  {item.notes && (
                    <p className="text-xs italic text-text-muted pt-0.5">
                      Note: &ldquo;{item.notes}&rdquo;
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 sm:flex sm:shrink-0 sm:pt-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={busyId === item.id}
                    onClick={() => void act(item.id, "APPROVE")}
                    className="h-10 w-full sm:h-8 sm:w-auto"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{busyId === item.id ? "..." : "Approve"}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={busyId === item.id}
                    onClick={() => {
                      setDecliningId(decliningId === item.id ? null : item.id);
                      setDeclineReason("");
                    }}
                    className="h-10 w-full sm:h-8 sm:w-auto"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Decline</span>
                  </Button>
                </div>
              </div>

              {decliningId === item.id && (
                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  <Input
                    value={declineReason}
                    onChange={(e) => setDeclineReason(e.target.value)}
                    placeholder="Optional reason (shown to customer)..."
                    className="h-9 flex-1 min-w-[200px] text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={busyId === item.id}
                    onClick={() => void act(item.id, "DECLINE", declineReason)}
                  >
                    Confirm decline
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setDecliningId(null)}
                  >
                    Cancel
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <CustomerHistoryModal
        customerId={selectedCustomerId}
        onClose={() => setSelectedCustomerId(null)}
      />
    </Card>
  );
}
