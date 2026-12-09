import { Suspense } from "react";
import { ForbiddenState, LoadingState } from "@/components/states/states";
import { ServicesTable } from "@/modules/core/catalog/components/catalog-tables";
import { getServices } from "@/modules/core/catalog/queries";
import { requireContext } from "@/modules/core/tenants/context";
import { can, canWrite } from "@/modules/platform/entitlements";

export const metadata = { title: "Servicios" };

async function Content() {
  const ctx = await requireContext("/panel/servicios");
  if (ctx.role !== "owner") return <main className="p-6"><ForbiddenState title="Los servicios y sus precios los maneja el dueño" /></main>;
  const showCommission = ctx.settings.commissionMode !== "none" && can(ctx.entitlements, "module:commissions");
  const services = await getServices(ctx.org.id);
  return <ServicesTable services={services} showCommission={showCommission} canWrite={canWrite(ctx.entitlements)} />;
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Content />
    </Suspense>
  );
}
