import { prisma } from "@/lib/db/prisma";
import { CatalogManager } from "@/components/admin/catalog-manager";

export const dynamic = "force-dynamic";

export default async function AdminCatalogPage() {
  const [services, staffList] = await Promise.all([
    prisma.service.findMany({
      include: { category: { select: { name: true } } },
      orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }],
    }),
    prisma.staff.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  return (
    <CatalogManager
      services={services.map((s) => ({
        id: s.id,
        name: s.name,
        categoryName: s.category.name,
        durationMinutes: s.durationMinutes,
        bufferMinutes: s.bufferMinutes,
        priceCents: s.priceCents,
        maxConcurrent: s.maxConcurrent,
        active: s.active,
        approvalMode: s.approvalMode,
      }))}
      staffList={staffList.map((st) => ({
        id: st.id,
        name: st.name,
        roleTitle: st.roleTitle,
        active: st.active,
      }))}
    />
  );
}
