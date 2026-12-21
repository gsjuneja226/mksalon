import * as React from "react";
import { BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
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

  const [pendingCount, upcomingCount] = await Promise.all([
    prisma.booking
      .count({ where: { status: BookingStatus.PENDING_APPROVAL } })
      .catch(() => 0),
    prisma.booking
      .count({
        where: {
          status: BookingStatus.CONFIRMED,
          endTime: { gt: new Date() },
        },
      })
      .catch(() => 0),
  ]);

  return (
    <AdminShell
      user={{
        name: owner.name,
        email: owner.email,
        role: owner.role,
      }}
      pendingCount={pendingCount}
      upcomingCount={upcomingCount}
    >
      {children}
    </AdminShell>
  );
}
