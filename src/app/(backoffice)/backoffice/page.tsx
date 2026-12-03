import { Suspense } from "react";
import { z } from "zod";
import { ForbiddenState, LoadingState } from "@/components/states/states";
import { getPlans } from "@/modules/platform/billing/queries";
import { adminClient } from "./guard";
import { Home } from "./home";
import { leadSchema, metricsSchema, type BoOrg } from "./schema";

export const metadata = { title: "Backoffice" };

async function Content() {
  const supabase = await adminClient("/backoffice");
  if (!supabase) return <ForbiddenState className="mx-auto max-w-md" title="Solo para el equipo de Glød" description="Esta sección es interna." />;
  const [orgs, metrics, leads, plans] = await Promise.all([
    supabase.rpc("bo_list_orgs"), supabase.rpc("bo_metrics"), supabase.rpc("bo_list_leads"), getPlans(),
  ]);
  for (const r of [orgs, metrics, leads]) if (r.error) throw r.error;
  return (
    <Home orgs={(orgs.data ?? []) as BoOrg[]} metrics={metricsSchema.parse(metrics.data)} leads={z.array(leadSchema).parse(leads.data)}
      plans={plans.map((p) => ({ code: p.code, name: p.name, priceGs: p.priceGs }))} />
  );
}

export default function Page() {
  return (
    <>
      <h1 className="font-display text-headline-lg uppercase">Inicio</h1>
      <Suspense fallback={<LoadingState />}>
        <Content />
      </Suspense>
    </>
  );
}
