"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCircle2, MessageSquare, Phone } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CustomerHistoryModal } from "@/components/admin/customer-history-modal";
import { cn, formatCurrency } from "@/lib/utils";

export interface UpcomingBookingItem {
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
  lastRemindedAtIso: string | null;
}

function getRelativeDayLabel(startIso: string): {
  label: string;
  isUrgent: boolean;
  within24h: boolean;
} {
  const start = new Date(startIso);
  const now = new Date();
  const diffMs = start.getTime() - now.getTime();
  const within24h = diffMs <= 24 * 60 * 60 * 1000 && diffMs >= -60 * 60 * 1000;

  const fmt = (d: Date) =>
    d.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const todayStr = fmt(now);
  const tomorrowStr = fmt(new Date(now.getTime() + 24 * 60 * 60 * 1000));
  const targetStr = fmt(start);

  if (diffMs < 0) return { label: "In progress", isUrgent: true, within24h: true };
  if (targetStr === todayStr) return { label: "Today", isUrgent: true, within24h: true };
  if (targetStr === tomorrowStr) return { label: "Tomorrow", isUrgent: true, within24h };
  const days = Math.max(2, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
  return { label: `In ${days} days`, isUrgent: false, within24h: false };
}

export function UpcomingRemindersPanel({
  initialItems,
}: {
  initialItems: UpcomingBookingItem[];
}) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [bulkSending, setBulkSending] = React.useState(false);
  const [cancellingId, setCancellingId] = React.useState<string | null>(null);
  const [cancelReason, setCancelReason] = React.useState("");
  const [selectedCustomerId, setSelectedCustomerId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ text: string; isError?: boolean } | null>(null);

  const unremindedNext24h = items.filter(
    (item) => getRelativeDayLabel(item.startTimeIso).within24h && !item.lastRemindedAtIso
  );

  async function sendReminder(id: string, quiet = false): Promise<boolean> {
    if (!quiet) {
      setBusyId(id);
      setFeedback(null);
    }
    try {
      const res = await fetch(`/api/admin/bookings/${id}/remind`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        remindedAtIso?: string;
      };
      if (!res.ok) {
        if (!quiet) {
          setFeedback({ text: data.error || "Could not send reminder.", isError: true });
        }
        return false;
      }
      const ts = data.remindedAtIso || new Date().toISOString();
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, lastRemindedAtIso: ts } : item))
      );
      if (!quiet) {
        setFeedback({ text: "Reminder email sent to customer." });
        router.refresh();
      }
      return true;
    } catch {
      if (!quiet) {
        setFeedback({ text: "Network error sending reminder.", isError: true });
      }
      return false;
    } finally {
      if (!quiet) setBusyId(null);
    }
  }

  async function remindAllNext24h() {
    if (unremindedNext24h.length === 0) return;
    setBulkSending(true);
    setFeedback(null);
    let sent = 0;
    for (const item of unremindedNext24h) {
      const ok = await sendReminder(item.id, true);
      if (ok) sent++;
    }
    setBulkSending(false);
    setFeedback({
      text:
        sent === unremindedNext24h.length
          ? `Sent ${sent} reminder email${sent === 1 ? "" : "s"}.`
          : `Sent ${sent} of ${unremindedNext24h.length} reminders — check Gmail settings.`,
      isError: sent < unremindedNext24h.length,
    });
    router.refresh();
  }

  async function updateStatus(
    id: string,
    action: "COMPLETE" | "NO_SHOW" | "CANCEL",
    reason?: string
  ) {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/bookings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setFeedback({ text: data.error || "Action failed.", isError: true });
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== id));
      setCancellingId(null);
      setCancelReason("");
      setFeedback({
        text:
          action === "COMPLETE"
            ? "Marked as completed."
            : action === "NO_SHOW"
              ? "Marked as no-show."
              : "Appointment cancelled.",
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-2xl font-medium text-brand">
            Upcoming bookings &amp; reminders
          </h2>
          <Badge variant={items.length > 0 ? "success" : "default"}>
            {items.length}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {unremindedNext24h.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="primary"
              disabled={bulkSending}
              onClick={() => void remindAllNext24h()}
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {bulkSending
                  ? "Sending..."
                  : `Remind next 24h (${unremindedNext24h.length})`}
              </span>
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <p
          role="status"
          className={cn(
            "text-xs font-medium",
            feedback.isError ? "text-danger" : "text-success"
          )}
        >
          {feedback.text}
        </p>
      )}

      {items.length === 0 ? (
        <p className="text-sm text-text-muted">
          No upcoming accepted bookings right now. Once you approve a request above, it will appear here with reminder and management buttons.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const rel = getRelativeDayLabel(item.startTimeIso);
            const start = new Date(item.startTimeIso);
            const end = new Date(item.endTimeIso);
            return (
              <div
                key={item.id}
                className={cn(
                  "rounded-2xl border p-4 space-y-3",
                  rel.isUrgent
                    ? "border-brand/30 bg-surface-soft"
                    : "border-border bg-background"
                )}
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={rel.isUrgent ? "warning" : "default"}>
                        {rel.label}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => setSelectedCustomerId(item.customerId)}
                        className="font-semibold text-brand underline decoration-border underline-offset-4 hover:decoration-brand cursor-pointer"
                      >
                        {item.customerName}
                      </button>
                      <span className="text-[11px] font-mono text-text-muted">
                        {item.reference}
                      </span>
                      {item.lastRemindedAtIso && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-medium text-success">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Reminded{" "}
                          {new Date(item.lastRemindedAtIso).toLocaleTimeString("en-US", {
                            timeZone: "America/New_York",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-medium text-text">
                      {item.servicesLabel} ·{" "}
                      <span className="text-brand">
                        {formatCurrency(item.totalPriceCents)}
                      </span>
                    </p>

                    <p className="text-xs text-text-muted">
                      <strong className="text-text">
                        {start.toLocaleDateString("en-US", {
                          timeZone: "America/New_York",
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}
                      </strong>{" "}
                      ·{" "}
                      {start.toLocaleTimeString("en-US", {
                        timeZone: "America/New_York",
                        hour: "numeric",
                        minute: "2-digit",
                      })}{" "}
                      –{" "}
                      {end.toLocaleTimeString("en-US", {
                        timeZone: "America/New_York",
                        hour: "numeric",
                        minute: "2-digit",
                      })}{" "}
                      ({item.totalDurationMinutes} min)
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs">
                      <span className="text-text-muted">{item.customerEmail}</span>
                      {item.customerPhone && (
                        <>
                          <a
                            href={`tel:${item.customerPhone.replace(/[^\d+]/g, "")}`}
                            className="inline-flex items-center gap-1 font-medium text-brand underline underline-offset-2"
                          >
                            <Phone className="h-3 w-3" aria-hidden="true" />
                            Call {item.customerPhone}
                          </a>
                          <a
                            href={`sms:${item.customerPhone.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(
                              `Hi ${item.customerName}, friendly reminder for your ${item.servicesLabel} appointment at MK Salon & Spa on ${start.toLocaleDateString("en-US", {
                                timeZone: "America/New_York",
                                weekday: "short",
                                month: "short",
                                day: "numeric",
                              })} at ${start.toLocaleTimeString("en-US", {
                                timeZone: "America/New_York",
                                hour: "numeric",
                                minute: "2-digit",
                              })}.`
                            )}`}
                            className="inline-flex items-center gap-1 font-medium text-brand underline underline-offset-2"
                          >
                            <MessageSquare className="h-3 w-3" aria-hidden="true" />
                            Text
                          </a>
                        </>
                      )}
                    </div>

                    {item.notes && (
                      <p className="text-xs italic text-text-muted">
                        Note: &ldquo;{item.notes}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 sm:flex sm:shrink-0 sm:flex-wrap sm:gap-1.5 sm:pt-0">
                    <Button
                      type="button"
                      size="sm"
                      variant={item.lastRemindedAtIso ? "secondary" : "primary"}
                      disabled={busyId === item.id || bulkSending}
                      onClick={() => void sendReminder(item.id)}
                      className="h-10 w-full sm:h-8 sm:w-auto"
                    >
                      <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {busyId === item.id
                          ? "Sending..."
                          : item.lastRemindedAtIso
                            ? "Resend"
                            : "Send reminder"}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={busyId === item.id}
                      onClick={() => void updateStatus(item.id, "COMPLETE")}
                      className="h-10 w-full sm:h-8 sm:w-auto"
                    >
                      Complete
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busyId === item.id}
                      onClick={() => void updateStatus(item.id, "NO_SHOW")}
                      className="h-9 w-full border border-border sm:h-8 sm:w-auto sm:border-0"
                    >
                      No-show
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-9 w-full border border-border text-danger sm:h-8 sm:w-auto sm:border-0"
                      disabled={busyId === item.id}
                      onClick={() => {
                        setCancellingId(cancellingId === item.id ? null : item.id);
                        setCancelReason("");
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>

                {cancellingId === item.id && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <Input
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Optional reason (emailed to customer)..."
                      className="h-9 flex-1 min-w-[200px] text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={busyId === item.id}
                      onClick={() => void updateStatus(item.id, "CANCEL", cancelReason)}
                    >
                      Confirm cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setCancellingId(null)}
                    >
                      Close
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <CustomerHistoryModal
        customerId={selectedCustomerId}
        onClose={() => setSelectedCustomerId(null)}
      />
    </Card>
  );
}
