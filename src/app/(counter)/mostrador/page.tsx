import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { QueueBoard } from "@/modules/core/queue/components/queue-board";
import { getActiveServices } from "@/modules/core/queue/queries";
import { SetupProgress } from "@/modules/core/tenants/components/setup-progress";
import { requireContext } from "@/modules/core/tenants/context";

export const metadata = { title: "Fila" };

async function Counter() {
  const ctx = await requireContext("/mostrador");
  const services = await getActiveServices(ctx.org.id);
  return (
    <>
      <SetupProgress ctx={ctx} />
      <QueueBoard
      branch={ctx.branch}
      orgName={ctx.org.name}
        services={services}
      />
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Counter />
    </Suspense>
  );
}
