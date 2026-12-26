"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar, LogOut, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { CustomerOtpLogin } from "@/components/auth/customer-otp-login";
import {
  ClerkCustomerLogoutButton,
  ClerkCustomerSignIn,
} from "@/components/auth/clerk-customer-auth";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, formatCurrency, formatDuration } from "@/lib/utils";

interface BookingRow {
  id: string;
  reference: string;
  status: string;
  startTime: string;
  endTime: string;
  totalDurationMinutes: number;
  totalPriceCents: number;
  notes?: string | null;
  internalNotes?: string | null;
  staff: { id: string; name: string } | null;
  items: { id: string; serviceNameSnapshot: string }[];
}

interface AccountData {
  customer: {
    id: string;
    email: string;
    name: string;
    phone: string | null;
    verifiedEmail: boolean;
    strikes: number;
    blocked: boolean;
  };
  bookings: BookingRow[];
}

function getBookingStatusDisplay(status: string): {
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
    case "CANCELLED_BY_CUSTOMER":
    case "CANCELLED_BY_ADMIN":
      return { label: "Cancelled", variant: "default" };
    default:
      return { label: status.replace(/_/g, " "), variant: "default" };
  }
}

function formatVisitWindow(startIso: string, endIso: string) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const datePart = start.toLocaleDateString("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const startTime = start.toLocaleTimeString("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
  });
  const endTime = end.toLocaleTimeString("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
  });
  return `${datePart} · ${startTime} – ${endTime}`;
}

function LiveStatusTracker({ status }: { status: string }) {
  const isPending = status === "PENDING_APPROVAL";
  const isAccepted = status === "CONFIRMED" || status === "COMPLETED";
  const isRejected = status === "DECLINED";

  if (!isPending && !isAccepted && !isRejected) return null;

  return (
    <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-xl border border-border bg-surface-soft p-2 text-center text-[10px] sm:gap-2 sm:p-2.5 sm:text-xs">
      <div className="font-semibold text-success">
        1. Request sent ✓
      </div>
      <div
        className={cn(
          "font-semibold",
          isPending ? "text-warning" : "text-success"
        )}
      >
        {isPending ? "2. Admin reviewing ●" : "2. Reviewed ✓"}
      </div>
      <div
        className={cn(
          "font-semibold",
          isAccepted
            ? "text-success"
            : isRejected
              ? "text-danger"
              : "text-text-muted font-normal"
        )}
      >
        {isAccepted
          ? "3. Accepted ✓"
          : isRejected
            ? "3. Rejected ✕"
            : "3. Decision"}
      </div>
    </div>
  );
}

export function AccountDashboard({
  initialData,
  clerkEnabled = false,
  serverNowIso,
}: {
  initialData: AccountData | null;
  clerkEnabled?: boolean;
  serverNowIso?: string;
}) {
  const router = useRouter();
  const [data, setData] = React.useState<AccountData | null>(initialData);
  const [refreshing, setRefreshing] = React.useState(false);
  const [nowMs, setNowMs] = React.useState(() =>
    serverNowIso ? new Date(serverNowIso).getTime() : 0
  );

  React.useEffect(() => {
    setNowMs(Date.now());
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  // Profile editor
  const [editingProfile, setEditingProfile] = React.useState(false);
  const [profileName, setProfileName] = React.useState(initialData?.customer.name || "");
  const [profilePhone, setProfilePhone] = React.useState(initialData?.customer.phone || "");
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [profileMsg, setProfileMsg] = React.useState<{ text: string; isError?: boolean } | null>(null);

  // Account deletion confirm
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  const refreshAccount = React.useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await fetch("/api/account", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as AccountData;
        setData(json);
        setNowMs(Date.now());
        if (!silent) {
          setProfileName(json.customer.name);
          setProfilePhone(json.customer.phone || "");
          router.refresh();
        }
      }
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, [router]);

  // Live tracking: auto-poll every 10s + refresh on tab focus while signed in
  React.useEffect(() => {
    if (!data) return;
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshAccount(true);
      }
    }, 10_000);
    const onFocus = () => void refreshAccount(true);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [data, refreshAccount]);

  async function handleLogout() {
    await fetch("/api/auth/customer/logout", { method: "POST" });
    setData(null);
    router.refresh();
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profileName.trim(),
          phone: profilePhone.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        customer?: { name: string; phone: string | null };
      };
      if (!res.ok || !json.customer) {
        setProfileMsg({ text: json.error || "Could not save profile.", isError: true });
        return;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              customer: {
                ...prev.customer,
                name: json.customer!.name,
                phone: json.customer!.phone,
              },
            }
          : prev
      );
      setEditingProfile(false);
      setProfileMsg({ text: "Profile updated." });
    } catch {
      setProfileMsg({ text: "Network error saving profile.", isError: true });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    try {
      const res = await fetch("/api/account", { method: "DELETE" });
      if (res.ok) {
        setData(null);
        router.refresh();
      }
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-md space-y-5 pb-12">
        <div className="space-y-1.5 text-center">
          <h1 className="font-display text-3xl font-medium text-text sm:text-4xl">
            Sign in or create an account
          </h1>
          <p className="text-xs text-text-muted sm:text-sm">
            Track your appointment approval status, view past visits, and update your contact info.
          </p>
        </div>
        {clerkEnabled ? (
          <ClerkCustomerSignIn
            redirectTo="/account"
            onSignedIn={() => void refreshAccount()}
          />
        ) : (
          <Card tone="white" className="p-5 sm:p-7">
            <CustomerOtpLogin
              onSuccess={() => {
                void refreshAccount();
              }}
            />
          </Card>
        )}
      </div>
    );
  }

  const now = nowMs > 0 ? new Date(nowMs) : new Date(0);
  const getEffectiveStatus = (b: BookingRow) =>
    b.status === "PENDING_APPROVAL" && nowMs > 0 && new Date(b.startTime).getTime() < nowMs
      ? "EXPIRED"
      : b.status;
  const pending = data.bookings.filter((b) => getEffectiveStatus(b) === "PENDING_APPROVAL");
  const upcomingBooked = data.bookings.filter(
    (b) => b.status === "CONFIRMED" && nowMs > 0 && new Date(b.endTime) >= now
  );
  const past = data.bookings.filter(
    (b) =>
      !pending.some((p) => p.id === b.id) &&
      !upcomingBooked.some((u) => u.id === b.id)
  );

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-medium text-text sm:text-4xl">
            {data.customer.name}
          </h1>
          <p className="mt-0.5 text-sm text-text-muted">
            {data.customer.email}
            {data.customer.phone ? ` · ${data.customer.phone}` : ""}
          </p>
          <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-success">
            <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" aria-hidden="true" />
            Live tracking enabled · updates automatically
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={refreshing}
            onClick={() => void refreshAccount()}
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            <span>Refresh</span>
          </Button>
          <Link href="/book" className={cn(buttonVariants({ variant: "primary", size: "sm" }))}>
            <Calendar className="h-4 w-4" aria-hidden="true" />
            <span>Book</span>
          </Link>
          {clerkEnabled ? (
            <ClerkCustomerLogoutButton
              onLoggedOut={() => {
                setData(null);
                router.refresh();
              }}
            />
          ) : (
            <Button variant="secondary" size="sm" onClick={handleLogout}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Log out</span>
            </Button>
          )}
        </div>
      </div>

      {/* Inline Profile Card */}
      <Card tone="soft" className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-brand">Contact details</p>
            {!data.customer.phone && !editingProfile && (
              <p className="text-xs text-warning">
                Add your phone number so the salon can call you if needed.
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setEditingProfile((p) => !p);
              setProfileName(data.customer.name);
              setProfilePhone(data.customer.phone || "");
              setProfileMsg(null);
            }}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{editingProfile ? "Cancel" : "Edit profile"}</span>
          </Button>
        </div>

        {profileMsg && (
          <p
            className={cn(
              "text-xs font-medium",
              profileMsg.isError ? "text-danger" : "text-success"
            )}
          >
            {profileMsg.text}
          </p>
        )}

        {editingProfile && (
          <form onSubmit={handleSaveProfile} className="grid gap-3 pt-1 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="acct-name" className="text-xs">Full name</Label>
              <Input
                id="acct-name"
                required
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="acct-phone" className="text-xs">Phone number</Label>
              <Input
                id="acct-phone"
                type="tel"
                placeholder="(614) 555-0123"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" variant="primary" size="sm" disabled={savingProfile}>
                {savingProfile ? "Saving..." : "Save details"}
              </Button>
            </div>
          </form>
        )}
      </Card>

      {/* Pending Requests */}
      {pending.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-medium text-text">
            Pending salon approval
          </h2>
          <div className="space-y-3">
            {pending.map((b) => (
              <Card
                key={b.id}
                tone="white"
                className="border-warning/40 bg-warning/5 p-4 sm:p-5 space-y-1.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="warning">Request Sent</Badge>
                  <span className="text-xs font-mono text-text-muted">{b.reference}</span>
                </div>
                <p className="font-display text-xl font-medium text-text">
                  {b.items.map((i) => i.serviceNameSnapshot).join(" + ")}
                </p>
                <p className="text-xs text-text-muted sm:text-sm">
                  {formatVisitWindow(b.startTime, b.endTime)} ·{" "}
                  {formatDuration(b.totalDurationMinutes)} · {formatCurrency(b.totalPriceCents)} (pay in salon)
                </p>
                <p className="text-xs text-text-muted">
                  Your request is sent. You&apos;ll get an email as soon as the salon accepts or rejects it.
                </p>
                <LiveStatusTracker status={b.status} />
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Upcoming Booked */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl font-medium text-text">
          Upcoming appointments
        </h2>
        {upcomingBooked.length === 0 ? (
          <Card tone="soft" className="p-5 text-sm text-text-muted">
            No confirmed upcoming appointments yet.{" "}
            <Link href="/book" className="font-medium text-brand underline underline-offset-4">
              Request an appointment
            </Link>
            .
          </Card>
        ) : (
          <div className="space-y-3">
            {upcomingBooked.map((b) => (
              <Card
                key={b.id}
                tone="white"
                className="space-y-2 p-4 sm:p-5"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="success">Accepted · Booked</Badge>
                      <span className="text-xs font-mono text-text-muted">{b.reference}</span>
                    </div>
                    <p className="font-display text-xl font-medium text-text">
                      {b.items.map((i) => i.serviceNameSnapshot).join(" + ")}
                    </p>
                    <p className="text-xs text-text-muted sm:text-sm">
                      {formatVisitWindow(b.startTime, b.endTime)} ·{" "}
                      {formatDuration(b.totalDurationMinutes)} · {formatCurrency(b.totalPriceCents)} (pay in salon)
                    </p>
                  </div>
                  <a
                    href={`/api/bookings/${b.id}/ics`}
                    className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
                  >
                    Add to calendar
                  </a>
                </div>
                <LiveStatusTracker status={b.status} />
              </Card>
            ))}
          </div>
        )}
        <p className="text-xs text-text-muted">
          To change or cancel a request, please call the salon at{" "}
          <a href="tel:+16148252255" className="font-medium text-brand underline">
            +1 (614) 825-2255
          </a>
          .
        </p>
      </section>

      {/* Past & Rejected */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl font-medium text-text">
          Past &amp; rejected
        </h2>
        {past.length === 0 ? (
          <p className="text-sm text-text-muted">No past appointments yet.</p>
        ) : (
          <div className="space-y-2.5">
            {past.map((b) => {
              const effStatus = getEffectiveStatus(b);
              const st = getBookingStatusDisplay(effStatus);
              return (
                <Card
                  key={b.id}
                  tone="soft"
                  className="space-y-2 p-4"
                >
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium text-text">
                        {b.items.map((i) => i.serviceNameSnapshot).join(" + ")}
                      </p>
                      <p className="text-xs text-text-muted">
                        {formatVisitWindow(b.startTime, b.endTime)} · {b.reference}
                      </p>
                      {b.status === "DECLINED" && b.internalNotes && (
                        <p className="text-xs text-danger">Note: {b.internalNotes}</p>
                      )}
                    </div>
                    <Badge variant={st.variant}>{st.label}</Badge>
                  </div>
                  <LiveStatusTracker status={effStatus} />
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Privacy / Data Deletion */}
      <div className="border-t border-border pt-5">
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-danger cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Delete my account data</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-danger/30 bg-danger/5 p-3.5 text-xs">
            <span className="text-text">
              This permanently removes your personal details from MK Salon &amp; Spa. Continue?
            </span>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={deleting}
              onClick={() => void handleDeleteAccount()}
            >
              {deleting ? "Deleting..." : "Yes, delete"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
