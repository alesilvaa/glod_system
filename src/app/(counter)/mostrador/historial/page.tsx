import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { QueueHistory } from "@/modules/core/queue/components/queue-history";
import { requireContext } from "@/modules/core/tenants/context";

export const metadata = { title: "Historial de la fila" };

async function History() {
  const ctx = await requireContext("/mostrador/historial");
  return <QueueHistory branchId={ctx.branch.id} />;
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <History />
    </Suspense>
  );
}
