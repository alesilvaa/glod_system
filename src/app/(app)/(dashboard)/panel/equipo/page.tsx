import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { StaffTable } from "@/modules/core/catalog/components/catalog-tables";
import { getStaff } from "@/modules/core/catalog/queries";
import { requireContext } from "@/modules/core/tenants/context";
import { can, canWrite, limit } from "@/modules/platform/entitlements";

export const metadata = { title: "Equipo" };

async function Content() {
  const ctx = await requireContext("/panel/equipo");
  // La comisión de cada barbero la ve y la define solo el dueño.
  const showCommission = ctx.role === "owner" && ctx.settings.commissionMode !== "none" && can(ctx.entitlements, "module:commissions");
  const staff = await getStaff(ctx.org.id);
  return (
    <StaffTable staff={staff} orgId={ctx.org.id} branch={ctx.branch} branches={ctx.branches.map((b) => ({ id: b.id, name: b.name }))}
      showCommission={showCommission} canWrite={canWrite(ctx.entitlements)} maxStaff={limit(ctx.entitlements, "max_staff")} />
  );
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Content />
    </Suspense>
  );
}
