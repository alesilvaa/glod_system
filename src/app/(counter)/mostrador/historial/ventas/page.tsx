import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { SalesHistory } from "@/modules/core/sales/components/sales-history";
import { requireContext } from "@/modules/core/tenants/context";

export const metadata = { title: "Ventas del día" };

async function Content() {
  const ctx = await requireContext("/mostrador/historial/ventas");
  return <SalesHistory key={ctx.branch.id} branchId={ctx.branch.id} canVoid={ctx.role === "owner" || ctx.role === "manager"} />;
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Content />
    </Suspense>
  );
}
