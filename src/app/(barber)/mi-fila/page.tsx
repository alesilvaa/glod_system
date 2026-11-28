import { Suspense } from "react";
import { EmptyState, LoadingState } from "@/components/states/states";
import { MyQueue } from "@/modules/core/queue/components/my-queue";
import { getActiveServices } from "@/modules/core/queue/queries";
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
  return <MyQueue branchId={ctx.branch.id} staffId={ctx.staffId} services={await getActiveServices(ctx.org.id)}
    showDaySummary={can(ctx.entitlements, "module:goals")} />;
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-4" />}>
      <Barber />
    </Suspense>
  );
}
