import { prisma } from "@/lib/db/prisma";
import { SettingsManager } from "@/components/admin/settings-manager";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const [settingsRows, notifications, auditLogs] = await Promise.all([
    prisma.setting.findMany(),
    prisma.notificationLog.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
  ]);

  const initialSettings: Record<string, string> = {};
  for (const row of settingsRows) {
    initialSettings[row.key] = row.value;
  }

  return (
    <SettingsManager
      initialSettings={initialSettings}
      notifications={notifications.map((n) => ({
        ...n,
        createdAt: n.createdAt.toISOString(),
      }))}
      auditLogs={auditLogs.map((a) => ({
        ...a,
        createdAt: a.createdAt.toISOString(),
      }))}
    />
  );
}
