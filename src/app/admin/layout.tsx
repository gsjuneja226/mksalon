import * as React from "react";
import { requireAdminSession } from "@/lib/auth/admin-auth";
import { AdminShell } from "@/components/admin/admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAdminSession();

  return (
    <AdminShell
      user={{
        name: user.name || "Mikky (Owner)",
        email: user.email || "owner@mksalonandspa.com",
        role: user.role === "STAFF" ? "STAFF" : "OWNER",
      }}
    >
      {children}
    </AdminShell>
  );
}
