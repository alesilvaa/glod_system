import { Suspense } from "react";
import { ForbiddenState, LoadingState } from "@/components/states/states";
import { getPlans } from "@/modules/platform/billing/queries";
import { adminClient } from "../guard";
import type { BoOrg } from "../schema";
import { OrgTable } from "./org-table";

export const metadata = { title: "Negocios" };

async function Content() {
  const supabase = await adminClient("/backoffice/negocios");
  if (!supabase) return <ForbiddenState className="mx-auto max-w-md" title="Solo para el equipo de Glød" description="Esta sección es interna." />;
  const [{ data, error }, plans] = await Promise.all([supabase.rpc("bo_list_orgs"), getPlans()]);
  if (error) throw error;
  return <OrgTable orgs={(data ?? []) as BoOrg[]} plans={plans.map((p) => ({ code: p.code, name: p.name, priceGs: p.priceGs }))} />;
}

export default function Page() {
  return (
    <>
      <h1 className="font-display text-headline-lg uppercase">Negocios</h1>
      <Suspense fallback={<LoadingState />}>
        <Content />
      </Suspense>
    </>
  );
}
