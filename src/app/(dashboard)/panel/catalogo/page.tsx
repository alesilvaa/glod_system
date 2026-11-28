import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { CatalogView } from "@/modules/core/catalog/components/catalog-view";
import { getCatalog } from "@/modules/core/catalog/queries";
import { requireContext } from "@/modules/core/tenants/context";
import { can, canWrite, limit } from "@/modules/platform/entitlements";

export const metadata = { title: "Catálogo y equipo" };

async function Catalog() {
  const ctx = await requireContext("/panel/catalogo");
  const data = await getCatalog(ctx);
  return (
    <CatalogView
      data={data}
      orgId={ctx.org.id}
      branch={ctx.branch}
      branches={ctx.branches.map((b) => ({ id: b.id, name: b.name }))}
      showCommission={ctx.settings.commissionMode !== "none" && can(ctx.entitlements, "module:commissions")}
      stockEnabled={can(ctx.entitlements, "module:inventory")}
      isOwner={ctx.role === "owner"}
      canWrite={canWrite(ctx.entitlements)}
      maxStaff={limit(ctx.entitlements, "max_staff")}
    />
  );
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Catalog />
    </Suspense>
  );
}
