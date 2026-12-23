"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SettingsManager({
  initialSettings,
  notifications,
  auditLogs,
}: {
  initialSettings: Record<string, string>;
  notifications: {
    id: string;
    recipient: string;
    template: string;
    status: string;
    errorMessage: string | null;
    createdAt: string;
  }[];
  auditLogs: {
    id: string;
    actorEmail: string | null;
    action: string;
    entityType: string;
    createdAt: string;
  }[];
}) {
  const router = useRouter();
  const [settings, setSettings] = React.useState(initialSettings);
  const [saved, setSaved] = React.useState(false);
  const [clearing, setClearing] = React.useState(false);
  const [clearMessage, setClearMessage] = React.useState("");

  async function handleClearTestData() {
    if (
      !window.confirm(
        "Clear all bookings, customers, walk-ins, waitlist, and logs? Your services, prices, staff, shop hours, and owner login will NOT be deleted."
      )
    ) {
      return;
    }
    setClearing(true);
    setClearMessage("");
    try {
      const res = await fetch("/api/admin/clear-test-data", { method: "POST" });
      if (res.ok) {
        setClearMessage("Cleared bookings, customers, and logs. Services & staff preserved.");
        router.refresh();
      } else {
        setClearMessage("Could not clear data right now.");
      }
    } catch {
      setClearMessage("Network error. Please try again.");
    } finally {
      setClearing(false);
    }
  }

  function updateField(key: string, value: string) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings }),
    });
    if (res.ok) {
      setSaved(true);
      router.refresh();
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-4xl font-medium text-brand">
          Settings, Notifications &amp; Audit Log
        </h1>
        {saved && <Badge variant="success">Settings saved</Badge>}
      </div>

      <Card tone="white" className="p-6 space-y-5">
        <h2 className="font-display text-2xl font-medium text-brand">
          Booking &amp; policy settings
        </h2>
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1">
            <Label>Approval mode</Label>
            <select
              value={settings.approvalMode || "AUTO"}
              onChange={(e) => updateField("approvalMode", e.target.value)}
              className="h-11 w-full rounded-2xl border border-input bg-background px-3 text-sm"
            >
              <option value="AUTO">Auto-confirm</option>
              <option value="MANUAL">Manual approval required</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label>Min notice (hours)</Label>
            <Input
              type="number"
              value={settings.minNoticeHours || "2"}
              onChange={(e) => updateField("minNoticeHours", e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>Cancellation window (hours)</Label>
            <Input
              type="number"
              value={settings.cancellationHours || "24"}
              onChange={(e) => updateField("cancellationHours", e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>Grace period (minutes)</Label>
            <Input
              type="number"
              value={settings.lateArrivalGraceMinutes || "10"}
              onChange={(e) => updateField("lateArrivalGraceMinutes", e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>Max reschedules</Label>
            <Input
              type="number"
              value={settings.maxReschedules || "2"}
              onChange={(e) => updateField("maxReschedules", e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>No-show strike limit</Label>
            <Input
              type="number"
              value={settings.maxNoShowStrikes || "3"}
              onChange={(e) => updateField("maxNoShowStrikes", e.target.value)}
            />
          </div>
          <div className="sm:col-span-3">
            <Button type="submit" variant="primary" size="md">
              Save policies
            </Button>
          </div>
        </form>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card tone="white" className="p-6 space-y-3">
          <h2 className="font-display text-2xl font-medium text-brand">
            Recent notifications
          </h2>
          {notifications.length === 0 ? (
            <p className="text-xs text-text-muted">No notifications logged yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {notifications.map((n) => (
                <div key={n.id} className="flex items-center justify-between rounded-xl bg-surface-soft px-3 py-2">
                  <div>
                    <p className="font-medium text-text">{n.template} → {n.recipient}</p>
                    {n.errorMessage && <p className="text-danger">{n.errorMessage}</p>}
                  </div>
                  <Badge variant={n.status === "SENT" ? "success" : "danger"}>{n.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card tone="white" className="p-6 space-y-3">
          <h2 className="font-display text-2xl font-medium text-brand">
            Admin audit trail
          </h2>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-text-muted">No admin actions recorded yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {auditLogs.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-xl bg-surface-soft px-3 py-2">
                  <span>
                    <strong>{a.action}</strong> ({a.entityType}) by {a.actorEmail || "system"}
                  </span>
                  <span className="text-text-muted">
                    {new Date(a.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card tone="white" className="p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-danger/25">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-medium text-brand">
            Safe data reset (test bookings &amp; customers)
          </h2>
          <p className="text-xs text-text-muted">
            Clears bookings, customers, walk-ins, waitlist, and logs while keeping all services, prices, staff, shop hours, and your owner login intact.
          </p>
          {clearMessage && (
            <p className="text-xs font-medium text-brand">{clearMessage}</p>
          )}
        </div>
        <Button
          type="button"
          variant="secondary"
          disabled={clearing}
          onClick={handleClearTestData}
          className="shrink-0 border-danger/40 text-danger hover:bg-danger/10"
        >
          {clearing ? "Clearing..." : "Clear test bookings"}
        </Button>
      </Card>
    </div>
  );
}
