"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ContentAndQueueManager({
  walkIns,
  messages,
}: {
  walkIns: {
    id: string;
    customerName: string;
    estimatedWaitMinutes: number;
    status: string;
  }[];
  messages: {
    id: string;
    name: string;
    email: string;
    subject: string;
    message: string;
    status: string;
  }[];
}) {
  const router = useRouter();
  const [walkInName, setWalkInName] = React.useState("");
  const [walkInEta, setWalkInEta] = React.useState("20");
  const [imgTitle, setImgTitle] = React.useState("");
  const [imgUrl, setImgUrl] = React.useState("");
  const [imgCat, setImgCat] = React.useState("Brows");

  async function addWalkIn(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/admin/walkins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ADD",
        customerName: walkInName,
        estimatedWaitMinutes: Number(walkInEta) || 20,
      }),
    });
    setWalkInName("");
    router.refresh();
  }

  async function updateWalkIn(id: string, status: "SERVED" | "LEFT") {
    await fetch("/api/admin/walkins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "STATUS", id, status }),
    });
    router.refresh();
  }

  async function addGallery(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/admin/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ADD_GALLERY",
        title: imgTitle,
        category: imgCat,
        imageUrl: imgUrl,
        altText: imgTitle,
      }),
    });
    setImgTitle("");
    setImgUrl("");
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <h1 className="font-display text-4xl font-medium text-brand">
        Walk-in Queue, Gallery &amp; Inbox
      </h1>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card tone="white" className="p-6 space-y-4">
          <h2 className="font-display text-2xl font-medium text-brand">
            Live walk-in queue
          </h2>
          <form onSubmit={addWalkIn} className="flex flex-wrap gap-2">
            <Input
              required
              placeholder="Guest name"
              value={walkInName}
              onChange={(e) => setWalkInName(e.target.value)}
              className="max-w-[200px]"
            />
            <Input
              type="number"
              placeholder="ETA min"
              value={walkInEta}
              onChange={(e) => setWalkInEta(e.target.value)}
              className="w-24"
            />
            <Button type="submit" variant="primary" size="md">
              Add walk-in
            </Button>
          </form>

          <div className="space-y-2 pt-2">
            {walkIns.length === 0 ? (
              <p className="text-xs text-text-muted">No walk-ins waiting.</p>
            ) : (
              walkIns.map((w, idx) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-2xl border border-border bg-surface-soft px-4 py-3 text-sm"
                >
                  <div>
                    <span className="font-medium text-brand">#{idx + 1} {w.customerName}</span>
                    <span className="ml-2 text-xs text-text-muted">~{w.estimatedWaitMinutes} min</span>
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => updateWalkIn(w.id, "SERVED")}>
                      Served
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => updateWalkIn(w.id, "LEFT")}>
                      Left
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card tone="white" className="p-6 space-y-4">
          <h2 className="font-display text-2xl font-medium text-brand">
            Add gallery photo
          </h2>
          <form onSubmit={addGallery} className="space-y-3">
            <div className="space-y-1">
              <Label>Title</Label>
              <Input required value={imgTitle} onChange={(e) => setImgTitle(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Image URL (Cloudinary / UploadThing / CDN)</Label>
              <Input type="url" required value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Category</Label>
              <select
                value={imgCat}
                onChange={(e) => setImgCat(e.target.value)}
                className="h-11 w-full rounded-2xl border border-input bg-background px-3 text-sm"
              >
                <option value="Brows">Brows</option>
                <option value="Lashes">Lashes</option>
                <option value="Facials">Facials</option>
                <option value="Studio">Studio</option>
              </select>
            </div>
            <Button type="submit" variant="primary" size="sm">Publish photo</Button>
          </form>
        </Card>
      </div>

      <Card tone="white" className="p-6 space-y-4">
        <h2 className="font-display text-2xl font-medium text-brand">Contact inbox</h2>
        {messages.length === 0 ? (
          <p className="text-sm text-text-muted">No contact messages yet.</p>
        ) : (
          <div className="space-y-3">
            {messages.map((m) => (
              <div key={m.id} className="rounded-2xl border border-border bg-surface-soft p-4 text-sm">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-brand">{m.subject}</p>
                  <Badge variant={m.status === "NEW" ? "warning" : "default"}>{m.status}</Badge>
                </div>
                <p className="text-xs text-text-muted">{m.name} ({m.email})</p>
                <p className="mt-2 text-text">{m.message}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
