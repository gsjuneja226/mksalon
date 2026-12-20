import * as React from "react";
import { requireAdminSession } from "@/lib/auth/admin-auth";
import { AdminShell } from "@/components/admin/admin-shell";
import { OwnerLoginForm } from "@/components/admin/owner-login-form";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const owner = await requireAdminSession();

  if (!owner) {
    return <OwnerLoginForm />;
  }

  return (
    <AdminShell
      user={{
        name: owner.name,
        email: owner.email,
        role: owner.role,
      }}
    >
      {children}
    </AdminShell>
  );
}
