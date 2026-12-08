import { Suspense } from "react";
import { ForbiddenState, LoadingState } from "@/components/states/states";
import { createClient } from "@/lib/supabase/server";
import { GoalsView } from "@/modules/core/goals/components/goals-view";
import { requireContext } from "@/modules/core/tenants/context";
import { LockedFeature } from "@/components/states/locked";
import { can, canWrite } from "@/modules/platform/entitlements";

export const metadata = { title: "Metas" };

async function Goals() {
  const ctx = await requireContext("/panel/metas");
  if (ctx.role !== "owner") return <main className="p-6"><ForbiddenState title="Las metas las define el dueño" /></main>;
  if (!can(ctx.entitlements, "module:goals")) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 items-center p-4">
        <LockedFeature className="w-full" isOwner={ctx.role === "owner"} title="Metas por barbero"
          description="Poné metas diarias, semanales o mensuales a cada barbero y seguí el avance en el panel y en su celular." />
      </main>
    );
  }
  const supabase = await createClient();
  const [{ data: staff, error: sErr }, { data: goals, error: gErr }] = await Promise.all([
    supabase.from("staff").select("id, display_name").eq("branch_id", ctx.branch.id).eq("active", true).order("display_name"),
    supabase.from("goals").select("branch_id, staff_id, period, target").eq("org_id", ctx.org.id).eq("metric", "revenue"),
  ]);
  if (sErr) throw sErr;
  if (gErr) throw gErr;
  const targetOf = (staffId: string | null, period: "day" | "week" | "month") =>
    goals?.find((g) => g.period === period && g.staff_id === staffId && (staffId ? true : g.branch_id === ctx.branch.id))?.target ?? null;
  const rowFor = (staffId: string | null, name: string) => ({
    staffId, name, targets: { day: targetOf(staffId, "day"), week: targetOf(staffId, "week"), month: targetOf(staffId, "month") },
  });
  const rows = [rowFor(null, `Sucursal ${ctx.branch.name}`), ...(staff ?? []).map((s) => rowFor(s.id, s.display_name))];
  return <GoalsView rows={rows} branchName={ctx.branch.name} canWrite={canWrite(ctx.entitlements)} />;
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Goals />
    </Suspense>
  );
}
