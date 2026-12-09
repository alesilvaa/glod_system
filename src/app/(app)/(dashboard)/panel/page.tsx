import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { serviceDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getOpenSession } from "@/modules/core/cash/queries";
import { Dashboard } from "@/modules/core/reports/components/dashboard";
import { getReport } from "@/modules/core/reports/queries";
import { PERIODS, type PeriodParam } from "@/modules/core/reports/types";
import { SetupProgress } from "@/modules/core/tenants/components/setup-progress";
import { requireContext } from "@/modules/core/tenants/context";
import { can } from "@/modules/platform/entitlements";

export const metadata = { title: "Resumen" };

async function Panel({ searchParams }: { searchParams: PageProps<"/panel">["searchParams"] }) {
  const ctx = await requireContext("/panel");
  const params = await searchParams;
  const features = {
    advanced: can(ctx.entitlements, "module:reports_advanced"),
    export: can(ctx.entitlements, "module:export"),
    multiBranch: can(ctx.entitlements, "module:multi_branch"),
    goals: can(ctx.entitlements, "module:goals"),
  };
  // El encargado ve solo el día de su sucursal (semana, mes y consolidado son del dueño).
  const owner = ctx.role === "owner";
  const asked: PeriodParam = owner && typeof params.periodo === "string" && params.periodo in PERIODS ? (params.periodo as PeriodParam) : "dia";
  // Sin reportes avanzados (Inicial) se muestra el día.
  const period: PeriodParam = asked !== "dia" && !features.advanced ? "dia" : asked;
  const multiBranch = ctx.branches.length > 1;
  const scope = owner && multiBranch && features.multiBranch && params.alcance === "todas" ? "todas" : "sucursal";

  const [report, session] = await Promise.all([
    getReport(ctx.org.id, scope === "todas" ? null : ctx.branch.id, PERIODS[period]),
    scope === "sucursal" ? getOpenSession(ctx.branch.id) : Promise.resolve(null),
  ]);

  let cash = null;
  if (session) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("cash_summary", { _session: session.id });
    const s = data as { label: string | null; expected_gs: number; by_method: Record<"cash" | "transfer" | "qr" | "card", number> } | null;
    if (s) cash = { label: s.label, byMethod: s.by_method, expectedGs: s.expected_gs };
  }

  return (
    <>
      <SetupProgress ctx={ctx} />
      <Dashboard report={report} period={period} scope={scope} multiBranch={multiBranch} branchName={ctx.branch.name}
        today={serviceDate()} cash={cash} features={features} ownerView={owner} />
    </>
  );
}

export default function Page({ searchParams }: PageProps<"/panel">) {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Panel searchParams={searchParams} />
    </Suspense>
  );
}
