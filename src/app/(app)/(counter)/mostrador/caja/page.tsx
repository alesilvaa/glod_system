import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { CashView } from "@/modules/core/cash/components/cash-view";
import { OpenCashForm } from "@/modules/core/cash/components/open-cash-form";
import { getOpenSession } from "@/modules/core/cash/queries";
import { getSellableCatalog } from "@/modules/core/sales/queries";
import { requireContext } from "@/modules/core/tenants/context";
import { can } from "@/modules/platform/entitlements";

export const metadata = { title: "Caja" };

async function Cash() {
  const ctx = await requireContext("/mostrador/caja");
  const inventory = can(ctx.entitlements, "module:inventory");
  const [session, catalog] = await Promise.all([
    getOpenSession(ctx.branch.id),
    inventory ? getSellableCatalog(ctx.org.id, ctx.branch.id, true) : Promise.resolve([]),
  ]);
  if (!session) return <OpenCashForm branchId={ctx.branch.id} branchName={ctx.branch.name} />;
  // Productos con control de stock: para registrar una compra de mercadería como egreso (plan Pro).
  const stockProducts = catalog.filter((c) => c.type === "product" && c.stock !== null)
    .map((c) => ({ id: c.id, name: c.name, stock: c.stock ?? 0 }));
  return <CashView key={session.id} branchId={ctx.branch.id} sessionId={session.id} canVoid={ctx.role === "owner" || ctx.role === "manager"}
    stockProducts={stockProducts} />;
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Cash />
    </Suspense>
  );
}
