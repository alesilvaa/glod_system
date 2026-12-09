import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { CustomersView } from "@/modules/core/customers/components/customers-view";
import { requireContext } from "@/modules/core/tenants/context";
import { canWrite } from "@/modules/platform/entitlements";

export const metadata = { title: "Clientes" };

async function Content() {
  const ctx = await requireContext("/mostrador/clientes");
  return (
    <CustomersView key={ctx.org.id} orgId={ctx.org.id} branchId={ctx.branch.id}
      canForget={ctx.role === "owner" || ctx.role === "manager"} canWrite={canWrite(ctx.entitlements)} />
  );
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Content />
    </Suspense>
  );
}
