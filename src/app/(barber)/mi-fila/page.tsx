import { Suspense } from "react";
import { EmptyState, LoadingState } from "@/components/states/states";
import { MyQueue } from "@/modules/core/queue/components/my-queue";
import { getActiveServices } from "@/modules/core/queue/queries";
import { getSellableCatalog } from "@/modules/core/sales/queries";
import { requireContext } from "@/modules/core/tenants/context";
import { can } from "@/modules/platform/entitlements";

export const metadata = { title: "Mi fila" };

async function Barber() {
  const ctx = await requireContext("/mi-fila");
  if (!ctx.staffId) {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <EmptyState
          className="max-w-md"
          title="Tu usuario no está vinculado a un barbero"
          description={`En ${ctx.branch.name} no hay un barbero asociado a tu cuenta. Para ver la fila completa usá el mostrador.`}
        />
      </main>
    );
  }
  const [services, catalog] = await Promise.all([
    getActiveServices(ctx.org.id),
    getSellableCatalog(ctx.org.id, ctx.branch.id, can(ctx.entitlements, "module:inventory")),
  ]);
  return <MyQueue branchId={ctx.branch.id} orgId={ctx.org.id} staffId={ctx.staffId} services={services} catalog={catalog}
    canCharge={ctx.settings.barberCanCharge} showDaySummary={can(ctx.entitlements, "module:goals")} />;
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-4" />}>
      <Barber />
    </Suspense>
  );
}
