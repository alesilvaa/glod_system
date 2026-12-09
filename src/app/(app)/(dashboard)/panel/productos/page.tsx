import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { ProductsTable } from "@/modules/core/catalog/components/catalog-tables";
import { getProducts } from "@/modules/core/catalog/queries";
import { requireContext } from "@/modules/core/tenants/context";
import { can, canWrite } from "@/modules/platform/entitlements";

export const metadata = { title: "Productos" };

async function Content() {
  const ctx = await requireContext("/panel/productos");
  const showCommission = ctx.settings.commissionMode !== "none" && can(ctx.entitlements, "module:commissions");
  const products = await getProducts(ctx.org.id, ctx.branch.id);
  return (
    <ProductsTable key={ctx.branch.id} products={products} branchId={ctx.branch.id} branchName={ctx.branch.name} showCommission={showCommission}
      stockEnabled={can(ctx.entitlements, "module:inventory")} isOwner={ctx.role === "owner"} canWrite={canWrite(ctx.entitlements)} />
  );
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Content />
    </Suspense>
  );
}
