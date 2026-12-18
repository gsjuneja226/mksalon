"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDuration } from "@/lib/utils";

export function CatalogManager({
  services,
  staffList,
}: {
  services: {
    id: string;
    name: string;
    categoryName: string;
    durationMinutes: number;
    bufferMinutes: number;
    priceCents: number;
    maxConcurrent: number;
    active: boolean;
    approvalMode: string;
  }[];
  staffList: {
    id: string;
    name: string;
    roleTitle: string;
    active: boolean;
  }[];
}) {
  const router = useRouter();
  const [msg, setMsg] = React.useState("");

  async function toggleServiceActive(srv: (typeof services)[number]) {
    await fetch("/api/admin/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "UPDATE_SERVICE",
        id: srv.id,
        name: srv.name,
        durationMinutes: srv.durationMinutes,
        bufferMinutes: srv.bufferMinutes,
        priceCents: srv.priceCents,
        maxConcurrent: srv.maxConcurrent,
        active: !srv.active,
        approvalMode: srv.approvalMode,
      }),
    });
    setMsg(`Updated ${srv.name}.`);
    router.refresh();
  }

  async function markSickToday(staffId: string, name: string) {
    const res = await fetch("/api/admin/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "MARK_SICK_TODAY", staffId }),
    });
    const data = (await res.json()) as { affectedCount?: number };
    setMsg(
      `${name} marked unavailable today (${data.affectedCount || 0} booking(s) need attention).`
    );
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-4xl font-medium text-brand">
          Services &amp; Staff
        </h1>
        {msg && <Badge variant="success">{msg}</Badge>}
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-medium text-brand">Staff team</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {staffList.map((st) => (
            <Card key={st.id} tone="white" className="p-5 space-y-3">
              <div>
                <p className="font-display text-2xl font-medium text-brand">{st.name}</p>
                <p className="text-xs text-text-muted">{st.roleTitle}</p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => markSickToday(st.id, st.name)}
              >
                Mark sick today
              </Button>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-medium text-brand">Services</h2>
        <Card tone="white" className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-soft text-xs text-text-muted">
              <tr>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {services.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-medium text-brand">{s.name}</td>
                  <td className="px-4 py-3 text-xs">{s.categoryName}</td>
                  <td className="px-4 py-3 text-xs">{formatDuration(s.durationMinutes)}</td>
                  <td className="px-4 py-3 text-xs">{formatCurrency(s.priceCents)}</td>
                  <td className="px-4 py-3">
                    <Badge variant={s.active ? "success" : "default"}>
                      {s.active ? "Active" : "Hidden"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => toggleServiceActive(s)}
                    >
                      {s.active ? "Disable" : "Enable"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>
    </div>
  );
}
