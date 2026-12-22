"use client";

import * as React from "react";
import { Phone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/utils";

interface CustomerHistoryResponse {
  customer: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    notes: string;
    strikes: number;
    blocked: boolean;
  };
  stats: {
    totalVisits: number;
    completedCount: number;
    noShowCount: number;
    totalSpentCents: number;
  };
  bookings: {
    id: string;
    reference: string;
    status: string;
    startTimeIso: string;
    endTimeIso: string;
    totalDurationMinutes: number;
    totalPriceCents: number;
    servicesLabel: string;
  }[];
}

function getBadgeInfo(status: string): {
  label: string;
  variant: "success" | "warning" | "danger" | "default";
} {
  switch (status) {
    case "CONFIRMED":
      return { label: "Booked", variant: "success" };
    case "PENDING_APPROVAL":
      return { label: "Pending", variant: "warning" };
    case "DECLINED":
      return { label: "Rejected", variant: "danger" };
    case "COMPLETED":
      return { label: "Completed", variant: "default" };
    case "NO_SHOW":
      return { label: "No-show", variant: "danger" };
    default:
      return { label: "Cancelled", variant: "default" };
  }
}

export function CustomerHistoryModal({
  customerId,
  onClose,
}: {
  customerId: string | null;
  onClose: () => void;
}) {
  const [data, setData] = React.useState<CustomerHistoryResponse | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [savingNotes, setSavingNotes] = React.useState(false);
  const [notesSavedMsg, setNotesSavedMsg] = React.useState("");

  React.useEffect(() => {
    if (!customerId) return;
    let active = true;
    setLoading(true);
    setError("");
    setData(null);
    setNotesSavedMsg("");

    fetch(`/api/admin/customers/${customerId}`)
      .then(async (res) => {
        const json = (await res.json()) as CustomerHistoryResponse & { error?: string };
        if (!res.ok) throw new Error(json.error || "Could not load customer.");
        if (!active) return;
        setData(json);
        setNotes(json.customer.notes || "");
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load customer.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [customerId]);

  React.useEffect(() => {
    if (!customerId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [customerId, onClose]);

  async function handleSaveNotes() {
    if (!customerId) return;
    setSavingNotes(true);
    setNotesSavedMsg("");
    try {
      const res = await fetch(`/api/admin/customers/${customerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes }),
      });
      if (!res.ok) {
        setNotesSavedMsg("Could not save note.");
        return;
      }
      setNotesSavedMsg("Staff note saved.");
    } catch {
      setNotesSavedMsg("Network error.");
    } finally {
      setSavingNotes(false);
    }
  }

  if (!customerId) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customer history and notes"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-[24px] border border-border bg-background p-5 shadow-2xl space-y-5 sm:rounded-[24px] sm:p-6"
      >
        <button
          type="button"
          aria-label="Close customer details"
          onClick={onClose}
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface-soft text-brand hover:bg-blush/50 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {loading && (
          <p className="py-8 text-center text-sm text-text-muted">Loading customer profile...</p>
        )}

        {error && (
          <p role="alert" className="py-6 text-center text-sm text-danger">
            {error}
          </p>
        )}

        {data && (
          <>
            <div className="pr-8 space-y-1">
              <h2 className="font-display text-2xl font-medium text-brand">
                {data.customer.name}
              </h2>
              <p className="text-xs text-text-muted">{data.customer.email}</p>
              {data.customer.phone && (
                <a
                  href={`tel:${data.customer.phone.replace(/[^\d+]/g, "")}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand underline underline-offset-2"
                >
                  <Phone className="h-3 w-3" aria-hidden="true" />
                  {data.customer.phone}
                </a>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-border bg-surface-soft p-3 text-center">
                <p className="text-[11px] text-text-muted">Total spent</p>
                <p className="font-display text-xl font-medium text-brand">
                  {formatCurrency(data.stats.totalSpentCents)}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-surface-soft p-3 text-center">
                <p className="text-[11px] text-text-muted">Completed</p>
                <p className="font-display text-xl font-medium text-brand">
                  {data.stats.completedCount}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-surface-soft p-3 text-center">
                <p className="text-[11px] text-text-muted">No-shows</p>
                <p className="font-display text-xl font-medium text-brand">
                  {data.stats.noShowCount}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="cust-staff-notes" className="text-xs font-semibold text-brand">
                Private staff notes
              </Label>
              <Textarea
                id="cust-staff-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Prefers light brown tint, sensitive skin..."
                className="text-sm"
              />
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  disabled={savingNotes}
                  onClick={() => void handleSaveNotes()}
                >
                  {savingNotes ? "Saving..." : "Save note"}
                </Button>
                {notesSavedMsg && (
                  <span className="text-xs font-medium text-success">
                    {notesSavedMsg}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-2 border-t border-border pt-4">
              <h3 className="text-xs font-semibold text-brand">
                Visit history ({data.bookings.length})
              </h3>
              {data.bookings.length === 0 ? (
                <p className="text-xs text-text-muted">No visits recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.bookings.map((b) => {
                    const badge = getBadgeInfo(b.status);
                    return (
                      <div
                        key={b.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-soft/70 p-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-text">
                            {b.servicesLabel}
                          </p>
                          <p className="text-[11px] text-text-muted">
                            {new Date(b.startTimeIso).toLocaleDateString("en-US", {
                              timeZone: "America/New_York",
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}{" "}
                            · {b.totalDurationMinutes} min · {formatCurrency(b.totalPriceCents)}
                          </p>
                        </div>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
