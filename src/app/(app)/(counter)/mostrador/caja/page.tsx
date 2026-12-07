import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { CashView } from "@/modules/core/cash/components/cash-view";
import { OpenCashForm } from "@/modules/core/cash/components/open-cash-form";
import { getOpenSession } from "@/modules/core/cash/queries";
import { requireContext } from "@/modules/core/tenants/context";

export const metadata = { title: "Caja" };

async function Cash() {
  const ctx = await requireContext("/mostrador/caja");
  const session = await getOpenSession(ctx.branch.id);
  if (!session) return <OpenCashForm branchId={ctx.branch.id} branchName={ctx.branch.name} />;
  return <CashView key={session.id} branchId={ctx.branch.id} sessionId={session.id} canVoid={ctx.role === "owner" || ctx.role === "manager"} />;
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Cash />
    </Suspense>
  );
}
