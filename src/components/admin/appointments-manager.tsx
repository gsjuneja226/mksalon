"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/utils";

interface BookingItem {
  id: string;
  reference: string;
  status: string;
  source: string;
  startTime: string;
  endTime: string;
  totalDurationMinutes: number;
  totalPriceCents: number;
  customer: { name: string; email: string };
  staff: { id: string; name: string } | null;
  items: { serviceNameSnapshot: string }[];
}

export function AppointmentsManager({
  initialBookings,
  services,
  staffList,
}: {
  initialBookings: BookingItem[];
  services: { id: string; name: string }[];
  staffList: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [bookings, setBookings] = React.useState(initialBookings);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [showManual, setShowManual] = React.useState(false);

  // Manual booking form
  const [customerName, setCustomerName] = React.useState("");
  const [customerEmail, setCustomerEmail] = React.useState("");
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [serviceId, setServiceId] = React.useState(services[0]?.id || "");
  const [staffId, setStaffId] = React.useState(staffList[0]?.id || "");
  const [dateTimeLocal, setDateTimeLocal] = React.useState("");
  const [source, setSource] = React.useState<"PHONE" | "WALK_IN">("PHONE");

  async function refreshList() {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (statusFilter) params.set("status", statusFilter);
    const res = await fetch(`/api/admin/bookings?${params.toString()}`);
    if (res.ok) {
      const data = (await res.json()) as { bookings: BookingItem[] };
      setBookings(data.bookings);
    }
  }

  async function runAction(
    bookingId: string,
    action: "APPROVE" | "DECLINE" | "COMPLETE" | "NO_SHOW" | "CANCEL"
  ) {
    await fetch(`/api/admin/bookings/${bookingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    await refreshList();
    router.refresh();
  }

  async function handleManualCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!dateTimeLocal) return;
    const res = await fetch("/api/admin/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerName,
        customerEmail,
        customerPhone,
        serviceIds: [serviceId],
        staffId,
        startTimeIso: new Date(dateTimeLocal).toISOString(),
        source,
      }),
    });
    if (res.ok) {
      setShowManual(false);
      setCustomerName("");
      setCustomerEmail("");
      setCustomerPhone("");
      await refreshList();
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-4xl font-medium text-brand">
          Appointments
        </h1>
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/admin/bookings?format=csv"
            download="mk-bookings-export.csv"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-background px-4 text-xs font-medium text-brand hover:bg-surface-soft"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </a>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setShowManual((p) => !p)}
          >
            <Plus className="h-4 w-4" />
            <span>Manual / walk-in booking</span>
          </Button>
        </div>
      </div>

      {showManual && (
        <Card tone="white" className="p-6">
          <form onSubmit={handleManualCreate} className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Customer name</Label>
              <Input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Customer email</Label>
              <Input type="email" required value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Phone</Label>
              <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Service</Label>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="h-11 w-full rounded-2xl border border-input bg-background px-3 text-sm"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Specialist</Label>
              <select
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
                className="h-11 w-full rounded-2xl border border-input bg-background px-3 text-sm"
              >
                {staffList.map((st) => (
                  <option key={st.id} value={st.id}>{st.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Date &amp; time</Label>
              <Input
                type="datetime-local"
                required
                value={dateTimeLocal}
                onChange={(e) => setDateTimeLocal(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Source</Label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as "PHONE" | "WALK_IN")}
                className="h-11 w-full rounded-2xl border border-input bg-background px-3 text-sm"
              >
                <option value="PHONE">Phone</option>
                <option value="WALK_IN">Walk-in</option>
              </select>
            </div>
            <div className="flex items-end gap-2 sm:col-span-2">
              <Button type="submit" variant="primary" size="md">Create booking</Button>
              <Button type="button" variant="ghost" size="md" onClick={() => setShowManual(false)}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      <Card tone="white" className="p-4 flex flex-wrap gap-3">
        <Input
          placeholder="Search reference, customer name, or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-11 rounded-2xl border border-input bg-background px-3 text-sm"
        >
          <option value="">All statuses</option>
          <option value="PENDING_APPROVAL">Pending approval</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="COMPLETED">Completed</option>
          <option value="NO_SHOW">No-show</option>
          <option value="CANCELLED_BY_CUSTOMER">Cancelled (customer)</option>
          <option value="CANCELLED_BY_ADMIN">Cancelled (admin)</option>
        </select>
        <Button type="button" variant="secondary" size="md" onClick={refreshList}>
          Apply filters
        </Button>
      </Card>

      <Card tone="white" className="overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-soft text-xs text-text-muted">
            <tr>
              <th className="px-4 py-3">Ref</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Service</th>
              <th className="px-4 py-3">Date &amp; time</th>
              <th className="px-4 py-3">Staff</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {bookings.map((b) => (
              <tr key={b.id} className="hover:bg-surface-soft/60">
                <td className="px-4 py-3 font-mono text-xs">{b.reference}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-text">{b.customer.name}</p>
                  <p className="text-xs text-text-muted">{b.customer.email}</p>
                </td>
                <td className="px-4 py-3">
                  <p>{b.items.map((i) => i.serviceNameSnapshot).join(" + ")}</p>
                  <p className="text-xs text-text-muted">{formatCurrency(b.totalPriceCents)}</p>
                </td>
                <td className="px-4 py-3 text-xs">
                  <p className="font-medium text-text">
                    {new Date(b.startTime).toLocaleDateString("en-US", {
                      timeZone: "America/New_York",
                      month: "short",
                      day: "numeric",
                    })}{" "}
                    ·{" "}
                    {new Date(b.startTime).toLocaleTimeString("en-US", {
                      timeZone: "America/New_York",
                      hour: "numeric",
                      minute: "2-digit",
                    })}{" "}
                    –{" "}
                    {new Date(b.endTime).toLocaleTimeString("en-US", {
                      timeZone: "America/New_York",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                  <p className="text-[11px] text-text-muted">
                    {b.totalDurationMinutes} min
                  </p>
                </td>
                <td className="px-4 py-3 text-xs">{b.staff?.name || "—"}</td>
                <td className="px-4 py-3">
                  <Badge variant={b.status === "CONFIRMED" ? "success" : "default"}>
                    {b.status.replace(/_/g, " ")}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {b.status === "PENDING_APPROVAL" && (
                      <>
                        <Button size="sm" variant="primary" onClick={() => runAction(b.id, "APPROVE")}>
                          Approve
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => runAction(b.id, "DECLINE")}>
                          Decline
                        </Button>
                      </>
                    )}
                    {b.status === "CONFIRMED" && (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => runAction(b.id, "COMPLETE")}>
                          Complete
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => runAction(b.id, "NO_SHOW")}>
                          No-show
                        </Button>
                        <Button size="sm" variant="ghost" className="text-danger" onClick={() => runAction(b.id, "CANCEL")}>
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
