import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { createClient } from "@/lib/supabase/server";
import { GoalsForm } from "@/modules/core/goals/components/goals-form";
import { requireContext } from "@/modules/core/tenants/context";
import { canWrite } from "@/modules/platform/entitlements";

export const metadata = { title: "Metas" };

async function Goals() {
  const ctx = await requireContext("/panel/metas");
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
  return <GoalsForm rows={rows} branchName={ctx.branch.name} canWrite={canWrite(ctx.entitlements)} />;
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Goals />
    </Suspense>
  );
}
