"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { fromZonedTime } from "date-fns-tz";
import { Download, Plus, Phone, RefreshCw, Check, X, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CustomerHistoryModal } from "@/components/admin/customer-history-modal";
import { cn, formatCurrency } from "@/lib/utils";

interface BookingItem {
  id: string;
  reference: string;
  status: string;
  source: string;
  startTime: string;
  endTime: string;
  totalDurationMinutes: number;
  totalPriceCents: number;
  notes: string | null;
  internalNotes: string | null;
  customer: { id: string; name: string; email: string; phone: string | null };
  items: { serviceNameSnapshot: string }[];
}

function getFriendlyStatus(status: string): {
  label: string;
  variant: "success" | "warning" | "danger" | "default";
} {
  switch (status) {
    case "CONFIRMED":
      return { label: "Booked", variant: "success" };
    case "PENDING_APPROVAL":
      return { label: "Pending Approval", variant: "warning" };
    case "DECLINED":
      return { label: "Request Rejected", variant: "danger" };
    case "COMPLETED":
      return { label: "Completed", variant: "default" };
    case "NO_SHOW":
      return { label: "No-show", variant: "danger" };
    case "EXPIRED":
      return { label: "Expired", variant: "default" };
    case "CANCELLED_BY_ADMIN":
    case "CANCELLED_BY_CUSTOMER":
      return { label: "Cancelled", variant: "default" };
    default:
      return { label: status.replace(/_/g, " "), variant: "default" };
  }
}

const FILTER_TABS = [
  { key: "", label: "All" },
  { key: "PENDING_APPROVAL", label: "Pending" },
  { key: "CONFIRMED", label: "Booked" },
  { key: "COMPLETED", label: "Completed" },
  { key: "DECLINED", label: "Rejected" },
  { key: "EXPIRED", label: "Expired" },
  { key: "CANCELLED", label: "Cancelled" },
];

function formatTimeRange(startIso: string, endIso: string) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const datePart = start.toLocaleDateString("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const startPart = start.toLocaleTimeString("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
  });
  const endPart = end.toLocaleTimeString("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
  });
  return { datePart, rangePart: `${startPart} – ${endPart}` };
}

export function AppointmentsManager({
  initialBookings,
  services,
  serverNowIso,
}: {
  initialBookings: BookingItem[];
  services: { id: string; name: string; durationMinutes: number }[];
  serverNowIso?: string;
}) {
  const router = useRouter();
  const [bookings, setBookings] = React.useState(initialBookings);
  const [nowMs, setNowMs] = React.useState(() =>
    serverNowIso ? new Date(serverNowIso).getTime() : 0
  );

  React.useEffect(() => {
    setNowMs(Date.now());
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const getEffectiveStatus = React.useCallback(
    (b: BookingItem) =>
      b.status === "PENDING_APPROVAL" && nowMs > 0 && new Date(b.startTime).getTime() < nowMs
        ? "EXPIRED"
        : b.status,
    [nowMs]
  );
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [showManual, setShowManual] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);
  const [decliningId, setDecliningId] = React.useState<string | null>(null);
  const [declineReason, setDeclineReason] = React.useState("");
  const [selectedCustomerId, setSelectedCustomerId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ text: string; isError?: boolean } | null>(null);

  // Manual booking form
  const [customerName, setCustomerName] = React.useState("");
  const [customerEmail, setCustomerEmail] = React.useState("");
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [serviceId, setServiceId] = React.useState(services[0]?.id || "");
  const [dateTimeLocal, setDateTimeLocal] = React.useState("");
  const [source, setSource] = React.useState<"PHONE" | "WALK_IN">("PHONE");
  const [creating, setCreating] = React.useState(false);

  async function refreshList() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/bookings");
      if (!res.ok) {
        setFeedback({ text: "Could not refresh bookings.", isError: true });
        return;
      }
      const data = (await res.json()) as { bookings: BookingItem[] };
      setBookings(data.bookings);
      setNowMs(Date.now());
    } catch {
      setFeedback({ text: "Network error refreshing bookings.", isError: true });
    } finally {
      setRefreshing(false);
    }
  }

  async function runAction(
    bookingId: string,
    action: "APPROVE" | "DECLINE" | "COMPLETE" | "NO_SHOW" | "CANCEL",
    reason?: string
  ) {
    setBusyId(bookingId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/bookings/${bookingId}`, {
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
        setFeedback({ text: data.error || "Action failed.", isError: true });
        return;
      }
      setDecliningId(null);
      setDeclineReason("");
      const emailNote =
        data.emailSent === true
          ? " Customer emailed."
          : data.emailSent === false
            ? " (Email not sent — check Gmail App Password.)"
            : "";
      setFeedback({
        text: `Updated successfully.${emailNote}`,
      });
      await refreshList();
      router.refresh();
    } catch {
      setFeedback({ text: "Network error. Please try again.", isError: true });
    } finally {
      setBusyId(null);
    }
  }

  async function handleManualCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!dateTimeLocal) return;
    setCreating(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          serviceIds: [serviceId],
          startTimeIso: fromZonedTime(dateTimeLocal, "America/New_York").toISOString(),
          source,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setFeedback({ text: data.error || "Could not create booking.", isError: true });
        return;
      }
      setShowManual(false);
      setCustomerName("");
      setCustomerEmail("");
      setCustomerPhone("");
      setDateTimeLocal("");
      setFeedback({ text: "Manual appointment added as Booked." });
      await refreshList();
      router.refresh();
    } catch {
      setFeedback({ text: "Network error creating booking.", isError: true });
    } finally {
      setCreating(false);
    }
  }

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings
      .filter((b) => {
        const effStatus = getEffectiveStatus(b);
        if (statusFilter === "CANCELLED") {
          return (
            effStatus === "CANCELLED_BY_ADMIN" || effStatus === "CANCELLED_BY_CUSTOMER"
          );
        }
        if (statusFilter && effStatus !== statusFilter) return false;
        if (!q) return true;
        return (
          b.reference.toLowerCase().includes(q) ||
          b.customer.name.toLowerCase().includes(q) ||
          b.customer.email.toLowerCase().includes(q) ||
          (b.customer.phone || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // Always pin active PENDING_APPROVAL to the top
        const aPending = getEffectiveStatus(a) === "PENDING_APPROVAL";
        const bPending = getEffectiveStatus(b) === "PENDING_APPROVAL";
        if (aPending && !bPending) return -1;
        if (bPending && !aPending) return 1;
        return new Date(b.startTime).getTime() - new Date(a.startTime).getTime();
      });
  }, [bookings, search, statusFilter, getEffectiveStatus]);

  function countForTab(key: string) {
    if (!key) return bookings.length;
    if (key === "CANCELLED") {
      return bookings.filter((b) => {
        const eff = getEffectiveStatus(b);
        return eff === "CANCELLED_BY_ADMIN" || eff === "CANCELLED_BY_CUSTOMER";
      }).length;
    }
    return bookings.filter((b) => getEffectiveStatus(b) === key).length;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-medium text-brand sm:text-4xl">
            Manage Appointments
          </h1>
          <p className="text-xs text-text-muted">
            Approve or decline requests, view exact service durations, or add phone/walk-in bookings.
          </p>
        </div>
        <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={refreshing}
            onClick={() => void refreshList()}
            className="h-10 w-full sm:h-9 sm:w-auto"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            <span>Refresh</span>
          </Button>
          <a
            href="/api/admin/bookings?format=csv"
            download="mk-bookings-export.csv"
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-medium text-brand hover:bg-surface-soft sm:h-9 sm:w-auto"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV</span>
          </a>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setShowManual((p) => !p)}
            className="h-10 w-full sm:h-9 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={cn(
            "rounded-2xl border px-4 py-2.5 text-xs font-medium",
            feedback.isError
              ? "border-danger/30 bg-danger/10 text-danger"
              : "border-success/30 bg-success/10 text-success"
          )}
        >
          {feedback.text}
        </div>
      )}

      {showManual && (
        <Card tone="white" className="p-4 sm:p-6">
          <h2 className="font-display text-xl font-medium text-brand mb-3">
            Add phone / walk-in booking
          </h2>
          <form onSubmit={handleManualCreate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1">
              <Label className="text-xs">Customer name</Label>
              <Input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Customer email</Label>
              <Input type="email" required value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Phone</Label>
              <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Service</Label>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="h-11 w-full rounded-2xl border border-input bg-background px-3 text-sm"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.durationMinutes}m)
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Date &amp; time (Ohio EST/EDT)</Label>
              <Input
                type="datetime-local"
                required
                value={dateTimeLocal}
                onChange={(e) => setDateTimeLocal(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Source</Label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as "PHONE" | "WALK_IN")}
                className="h-11 w-full rounded-2xl border border-input bg-background px-3 text-sm"
              >
                <option value="PHONE">Phone</option>
                <option value="WALK_IN">Walk-in</option>
              </select>
            </div>
            <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-3 pt-1">
              <Button type="submit" variant="primary" size="sm" disabled={creating}>
                {creating ? "Creating..." : "Create booking"}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowManual(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Search + Instant Filter Pills */}
      <Card tone="white" className="p-3.5 sm:p-4 space-y-3">
        <Input
          placeholder="Search name, email, phone, or reference..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-md"
        />
        <div className="flex flex-wrap gap-1.5">
          {FILTER_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            const count = countForTab(tab.key);
            return (
              <button
                key={tab.key || "all"}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-brand bg-brand text-white"
                    : "border-border bg-surface-soft text-text-muted hover:text-brand"
                )}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card tone="white" className="p-8 text-center text-sm text-text-muted">
          No appointments match your filter.
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((b) => {
            const effStatus = getEffectiveStatus(b);
            const st = getFriendlyStatus(effStatus);
            const t = formatTimeRange(b.startTime, b.endTime);
            const isPending = effStatus === "PENDING_APPROVAL";
            const isBooked = effStatus === "CONFIRMED";
            return (
              <Card
                key={b.id}
                tone="white"
                className={cn(
                  "p-4 sm:p-5 space-y-3",
                  isPending && "border-warning/45 bg-warning/5"
                )}
              >
                <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={st.variant}>{st.label}</Badge>
                      <button
                        type="button"
                        onClick={() => setSelectedCustomerId(b.customer.id)}
                        className="font-semibold text-brand underline decoration-border underline-offset-4 hover:decoration-brand cursor-pointer"
                      >
                        {b.customer.name}
                      </button>
                      <span className="text-[11px] font-mono text-text-muted">{b.reference}</span>
                      {b.source !== "ONLINE" && (
                        <span className="rounded-full bg-surface-soft px-2 py-0.5 text-[10px] text-text-muted">
                          {b.source}
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-medium text-text">
                      {b.items.map((i) => i.serviceNameSnapshot).join(" + ")} ·{" "}
                      <span className="text-brand">{formatCurrency(b.totalPriceCents)}</span>
                    </p>

                    <p className="text-xs text-text-muted">
                      <strong className="text-text">{t.datePart}</strong> · {t.rangePart}{" "}
                      ({b.totalDurationMinutes} min)
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
                      <span className="text-text-muted">{b.customer.email}</span>
                      {b.customer.phone && (
                        <a
                          href={`tel:${b.customer.phone.replace(/[^\d+]/g, "")}`}
                          className="inline-flex items-center gap-1 font-medium text-brand underline underline-offset-2"
                        >
                          <Phone className="h-3 w-3" aria-hidden="true" />
                          {b.customer.phone}
                        </a>
                      )}
                    </div>

                    {b.notes && (
                      <p className="text-xs italic text-text-muted">
                        Guest note: &ldquo;{b.notes}&rdquo;
                      </p>
                    )}
                    {b.internalNotes && (
                      <p className="text-xs text-danger">
                        Reason: {b.internalNotes}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 sm:flex sm:shrink-0 sm:flex-wrap sm:pt-0">
                    {isPending && (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={busyId === b.id}
                          onClick={() => void runAction(b.id, "APPROVE")}
                          className="h-10 w-full sm:h-8 sm:w-auto"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Approve</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={busyId === b.id}
                          onClick={() => {
                            setDecliningId(decliningId === b.id ? null : b.id);
                            setDeclineReason("");
                          }}
                          className="h-10 w-full sm:h-8 sm:w-auto"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Decline</span>
                        </Button>
                      </>
                    )}
                    {isBooked && (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={busyId === b.id}
                          className="h-10 w-full sm:h-8 sm:w-auto"
                          onClick={async () => {
                            setBusyId(b.id);
                            setFeedback(null);
                            try {
                              const res = await fetch(`/api/admin/bookings/${b.id}/remind`, {
                                method: "POST",
                              });
                              const data = (await res.json()) as { error?: string };
                              setFeedback(
                                res.ok
                                  ? { text: "Reminder email sent to customer." }
                                  : { text: data.error || "Could not send reminder.", isError: true }
                              );
                            } catch {
                              setFeedback({ text: "Network error sending reminder.", isError: true });
                            } finally {
                              setBusyId(null);
                            }
                          }}
                        >
                          <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Remind</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busyId === b.id}
                          onClick={() => void runAction(b.id, "COMPLETE")}
                          className="h-10 w-full sm:h-8 sm:w-auto"
                        >
                          Complete
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === b.id}
                          onClick={() => void runAction(b.id, "NO_SHOW")}
                          className="h-9 w-full border border-border sm:h-8 sm:w-auto sm:border-0"
                        >
                          No-show
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-9 w-full border border-border text-danger sm:h-8 sm:w-auto sm:border-0"
                          disabled={busyId === b.id}
                          onClick={() => {
                            setDecliningId(decliningId === b.id ? null : b.id);
                            setDeclineReason("");
                          }}
                        >
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {decliningId === b.id && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <Input
                      value={declineReason}
                      onChange={(e) => setDeclineReason(e.target.value)}
                      placeholder="Optional reason shown to customer..."
                      className="h-9 flex-1 min-w-[200px] text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={busyId === b.id}
                      onClick={() =>
                        void runAction(
                          b.id,
                          isPending ? "DECLINE" : "CANCEL",
                          declineReason
                        )
                      }
                    >
                      {isPending ? "Confirm decline" : "Confirm cancel"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setDecliningId(null)}
                    >
                      Close
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
      <CustomerHistoryModal
        customerId={selectedCustomerId}
        onClose={() => setSelectedCustomerId(null)}
      />
    </div>
  );
}
