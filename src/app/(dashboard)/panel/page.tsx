import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { serviceDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getOpenSession } from "@/modules/core/cash/queries";
import { Dashboard } from "@/modules/core/reports/components/dashboard";
import { getReport } from "@/modules/core/reports/queries";
import { PERIODS, type PeriodParam } from "@/modules/core/reports/types";
import { requireContext } from "@/modules/core/tenants/context";

export const metadata = { title: "Resumen" };

async function Panel({ searchParams }: { searchParams: PageProps<"/panel">["searchParams"] }) {
  const ctx = await requireContext("/panel");
  const params = await searchParams;
  const period: PeriodParam = typeof params.periodo === "string" && params.periodo in PERIODS ? (params.periodo as PeriodParam) : "dia";
  const multiBranch = ctx.branches.length > 1;
  const scope = multiBranch && params.alcance === "todas" ? "todas" : "sucursal";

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
    <Dashboard report={report} period={period} scope={scope} multiBranch={multiBranch} branchName={ctx.branch.name}
      today={serviceDate()} cash={cash} />
  );
}

export default function Page({ searchParams }: PageProps<"/panel">) {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Panel searchParams={searchParams} />
    </Suspense>
  );
}
