"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface CustomerRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  verifiedEmail: boolean;
  strikes: number;
  blocked: boolean;
  bookingsCount: number;
}

export function CustomersManager({ customers }: { customers: CustomerRow[] }) {
  const router = useRouter();

  async function toggleBlock(c: CustomerRow) {
    await fetch("/api/admin/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: c.id,
        blocked: !c.blocked,
        blockReason: !c.blocked ? "Blocked by salon admin" : null,
        strikes: c.strikes,
      }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-4xl font-medium text-brand">
        Customers CRM
      </h1>
      <Card tone="white" className="overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-soft text-xs text-text-muted">
            <tr>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Verified</th>
              <th className="px-4 py-3">Bookings</th>
              <th className="px-4 py-3">Strikes</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {customers.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3">
                  <p className="font-medium text-brand">{c.name}</p>
                  <p className="text-xs text-text-muted">{c.email}</p>
                </td>
                <td className="px-4 py-3 text-xs">{c.phone || "—"}</td>
                <td className="px-4 py-3">
                  <Badge variant={c.verifiedEmail ? "success" : "default"}>
                    {c.verifiedEmail ? "Verified" : "Unverified"}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-xs">{c.bookingsCount}</td>
                <td className="px-4 py-3 text-xs">{c.strikes}</td>
                <td className="px-4 py-3">
                  <Badge variant={c.blocked ? "danger" : "default"}>
                    {c.blocked ? "Blocked" : "Active"}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => toggleBlock(c)}
                  >
                    {c.blocked ? "Unblock" : "Block"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
