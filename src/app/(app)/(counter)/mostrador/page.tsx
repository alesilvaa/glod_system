import { Suspense } from "react";
import Link from "next/link";
import { History, Tv } from "lucide-react";
import { LoadingState } from "@/components/states/states";
import { createClient } from "@/lib/supabase/server";
import { QueueBoard } from "@/modules/core/queue/components/queue-board";
import { getActiveServices } from "@/modules/core/queue/queries";
import { getSellableCatalog } from "@/modules/core/sales/queries";
import { can } from "@/modules/platform/entitlements";
import { SetupProgress } from "@/modules/core/tenants/components/setup-progress";
import { requireContext } from "@/modules/core/tenants/context";

export const metadata = { title: "Fila" };

const tool = "flex h-11 items-center gap-2 rounded-xl border border-app-border px-3 text-label-lg hover:bg-app-bg-elevated";

async function Counter() {
  const ctx = await requireContext("/mostrador");
  const [services, catalog, { data: branch }] = await Promise.all([
    getActiveServices(ctx.org.id),
    getSellableCatalog(ctx.org.id, ctx.branch.id, can(ctx.entitlements, "module:inventory")),
    (await createClient()).from("branches").select("display_token").eq("id", ctx.branch.id).single(),
  ]);
  return (
    <>
      <SetupProgress ctx={ctx} />
      {/* Lo que no es de todos los días va acá arriba, chico: días anteriores y la pantalla de la sala. */}
      <div className="flex flex-wrap justify-end gap-2 px-4 pt-4 lg:px-6">
        <Link href="/mostrador/historial" className={tool}><History className="size-4" strokeWidth={1.75} /> Días anteriores</Link>
        {branch ? (
          <a href={`/tv/${branch.display_token}`} target="_blank" rel="noopener noreferrer" className={tool}>
            <Tv className="size-4" strokeWidth={1.75} /> Pantalla TV
          </a>
        ) : null}
      </div>
      <QueueBoard
        orgId={ctx.org.id}
        branch={ctx.branch}
        orgName={ctx.org.name}
        services={services}
        catalog={catalog}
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
