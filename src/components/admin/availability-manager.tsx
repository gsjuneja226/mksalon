"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { fromZonedTime } from "date-fns-tz";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface BlockItem {
  id: string;
  scope: string;
  staffId: string | null;
  startAt: string;
  endAt: string;
  recurrence: string;
  capacityOverride: number | null;
  reason: string;
}

export function AvailabilityManager({
  blocks,
  staffList,
  capacity,
  windowRule,
}: {
  blocks: BlockItem[];
  staffList: { id: string; name: string }[];
  capacity: {
    maxConcurrentStore: number;
    maxConcurrentPerSlot: number;
    maxBookingsPerDay: number;
    maxPerStaffPerDay: number;
  };
  windowRule: {
    rollingMaxAdvanceDays: number;
    openFromDateStr: string;
    openUntilDateStr: string;
  };
}) {
  const router = useRouter();
  const [scope, setScope] = React.useState<"STORE" | "STAFF">("STORE");
  const [staffId, setStaffId] = React.useState(staffList[0]?.id || "");
  const [startAt, setStartAt] = React.useState("");
  const [endAt, setEndAt] = React.useState("");
  const [recurrence, setRecurrence] = React.useState<"NONE" | "WEEKLY">("NONE");
  const [capacityOverride, setCapacityOverride] = React.useState("");
  const [reason, setReason] = React.useState("");

  // Capacity state
  const [maxStore, setMaxStore] = React.useState(String(capacity.maxConcurrentStore));
  const [maxSlot, setMaxSlot] = React.useState(String(capacity.maxConcurrentPerSlot));
  const [maxDay, setMaxDay] = React.useState(String(capacity.maxBookingsPerDay));
  const [maxStaffDay, setMaxStaffDay] = React.useState(String(capacity.maxPerStaffPerDay));

  // Window state
  const [rollingDays, setRollingDays] = React.useState(
    String(windowRule.rollingMaxAdvanceDays)
  );
  const [openFrom, setOpenFrom] = React.useState(windowRule.openFromDateStr);
  const [openUntil, setOpenUntil] = React.useState(windowRule.openUntilDateStr);
  const [msg, setMsg] = React.useState("");

  async function handleCreateBlock(e: React.FormEvent) {
    e.preventDefault();
    if (!startAt || !endAt) return;
    const res = await fetch("/api/admin/availability", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CREATE_BLOCK",
        scope,
        staffId: scope === "STAFF" ? staffId : null,
        startAtIso: fromZonedTime(startAt, "America/New_York").toISOString(),
        endAtIso: fromZonedTime(endAt, "America/New_York").toISOString(),
        recurrence,
        capacityOverride: capacityOverride ? Number(capacityOverride) : null,
        reason,
      }),
    });
    if (res.ok) {
      setReason("");
      setMsg("Block saved.");
      router.refresh();
    }
  }

  async function handleDeleteBlock(id: string) {
    await fetch("/api/admin/availability", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "DELETE_BLOCK", id }),
    });
    router.refresh();
  }

  async function handleSaveCapacity(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/availability", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "UPDATE_CAPACITY",
        maxConcurrentStore: Number(maxStore),
        maxConcurrentPerSlot: Number(maxSlot),
        maxBookingsPerDay: Number(maxDay),
        maxPerStaffPerDay: Number(maxStaffDay),
      }),
    });
    if (res.ok) {
      setMsg("Capacity rules updated.");
      router.refresh();
    }
  }

  async function handleSaveWindow(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/availability", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "UPDATE_WINDOW",
        openFromDateStr: openFrom || null,
        openUntilDateStr: openUntil || null,
        rollingMaxAdvanceDays: Number(rollingDays),
      }),
    });
    if (res.ok) {
      setMsg("Booking window updated.");
      router.refresh();
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-4xl font-medium text-brand">
            Availability, Capacity &amp; Blocks
          </h1>
          <p className="text-sm text-text-muted">
            Configure store chairs, booking windows, and blocked or reduced-capacity periods.
          </p>
        </div>
        {msg && <Badge variant="success">{msg}</Badge>}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card tone="white" className="p-6 space-y-4">
          <h2 className="font-display text-2xl font-medium text-brand">Capacity limits</h2>
          <form onSubmit={handleSaveCapacity} className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Stations / Chairs</Label>
              <Input type="number" value={maxStore} onChange={(e) => setMaxStore(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Max per slot</Label>
              <Input type="number" value={maxSlot} onChange={(e) => setMaxSlot(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Max bookings / day</Label>
              <Input type="number" value={maxDay} onChange={(e) => setMaxDay(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Max per staff / day</Label>
              <Input type="number" value={maxStaffDay} onChange={(e) => setMaxStaffDay(e.target.value)} />
            </div>
            <div className="col-span-2">
              <Button type="submit" variant="primary" size="sm">Save capacity</Button>
            </div>
          </form>
        </Card>

        <Card tone="white" className="p-6 space-y-4">
          <h2 className="font-display text-2xl font-medium text-brand">Booking window</h2>
          <form onSubmit={handleSaveWindow} className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>Rolling days</Label>
              <Input type="number" value={rollingDays} onChange={(e) => setRollingDays(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Open from</Label>
              <Input type="date" value={openFrom} onChange={(e) => setOpenFrom(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Open until</Label>
              <Input type="date" value={openUntil} onChange={(e) => setOpenUntil(e.target.value)} />
            </div>
            <div className="col-span-3">
              <Button type="submit" variant="primary" size="sm">Save window</Button>
            </div>
          </form>
        </Card>
      </div>

      <Card tone="white" className="p-6 space-y-5">
        <h2 className="font-display text-2xl font-medium text-brand">
          Add block or busy period
        </h2>
        <form onSubmit={handleCreateBlock} className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1">
            <Label>Scope</Label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as "STORE" | "STAFF")}
              className="h-11 w-full rounded-2xl border border-input bg-background px-3 text-sm"
            >
              <option value="STORE">Whole store</option>
              <option value="STAFF">Specific staff</option>
            </select>
          </div>
          {scope === "STAFF" && (
            <div className="space-y-1">
              <Label>Staff member</Label>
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
          )}
          <div className="space-y-1">
            <Label>From</Label>
            <Input type="datetime-local" required value={startAt} onChange={(e) => setStartAt(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>To</Label>
            <Input type="datetime-local" required value={endAt} onChange={(e) => setEndAt(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Recurrence</Label>
            <select
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as "NONE" | "WEEKLY")}
              className="h-11 w-full rounded-2xl border border-input bg-background px-3 text-sm"
            >
              <option value="NONE">One-off</option>
              <option value="WEEKLY">Weekly</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label>Capacity override (blank = full block)</Label>
            <Input
              type="number"
              min={0}
              max={10}
              placeholder="e.g. 1 for busy"
              value={capacityOverride}
              onChange={(e) => setCapacityOverride(e.target.value)}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Internal reason</Label>
            <Input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Staff training / deep clean" />
          </div>
          <div className="flex items-end">
            <Button type="submit" variant="primary" size="md">Add block</Button>
          </div>
        </form>

        <div className="space-y-2 border-t border-border pt-4">
          <h3 className="text-sm font-medium text-brand">Active blocks</h3>
          {blocks.length === 0 ? (
            <p className="text-xs text-text-muted">No active blocks configured.</p>
          ) : (
            <div className="space-y-2">
              {blocks.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-soft px-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-medium text-brand">{b.scope}</span> · {b.reason} ·{" "}
                    {new Date(b.startAt).toLocaleString()} – {new Date(b.endAt).toLocaleString()}
                    {b.capacityOverride !== null && ` (Cap: ${b.capacityOverride})`}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-danger"
                    onClick={() => handleDeleteBlock(b.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
