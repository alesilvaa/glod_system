import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { CashClosings } from "@/modules/core/cash/components/cash-closings";
import { requireContext } from "@/modules/core/tenants/context";

export const metadata = { title: "Cierres de caja" };

async function Content() {
  const ctx = await requireContext("/mostrador/historial/cierres");
  return <CashClosings key={ctx.branch.id} branchId={ctx.branch.id} />;
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Content />
    </Suspense>
  );
}
