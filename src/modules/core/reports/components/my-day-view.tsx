"use client";

import { CheckCircle2 } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "@/components/states/states";
import { formatTime } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useMyDay } from "../my-day";
import { pct } from "../types";

/** "Mi día" del barbero: servicios cobrados hoy, lo generado y su meta. */
export function MyDayView({ staffId }: { staffId: string }) {
  const q = useMyDay(staffId);
  if (q.isPending) return <LoadingState className="p-4" rows={2} />;
  if (q.isError) return <div className="p-4"><ErrorState onRetry={() => q.refetch()} /></div>;
  const d = q.data;
  const p = pct(d.revenue_gs, d.goal_gs);

  return (
    <main className="flex flex-1 flex-col gap-5 p-4">
      <h1 className="font-display text-headline-lg uppercase">Mi día</h1>
      <section className="flex flex-col gap-4 rounded-2xl bg-surface p-5 text-text-main" aria-label="Resumen de hoy">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-label-lg text-text-muted">Generaste hoy</p>
            <p className="num text-display-kpi-mobile text-primary">{formatGs(d.revenue_gs)}</p>
          </div>
          <div>
            <p className="text-label-lg text-text-muted">Servicios</p>
            <p className="num text-display-kpi-mobile">{d.services_count}</p>
          </div>
        </div>
        {d.goal_gs ? (
          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-label-lg">
              <span>Meta del día: {formatGs(d.goal_gs)}</span>
              <span className={cn((p ?? 0) >= 100 && "text-success")}>{p}%</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-neutral-bg" role="meter" aria-label="Avance de la meta"
              aria-valuenow={Math.min(100, p ?? 0)} aria-valuemin={0} aria-valuemax={100}>
              <div className={cn("h-full rounded-full", (p ?? 0) >= 100 ? "bg-success" : "bg-primary")} style={{ width: `${Math.min(100, p ?? 0)}%` }} />
            </div>
            {(p ?? 0) >= 100 ? <p className="flex items-center gap-1 text-label-lg text-success"><CheckCircle2 className="size-4" /> ¡Meta cumplida!</p> : null}
          </div>
        ) : (
          <p className="text-label-lg text-text-muted">Todavía no tenés una meta diaria cargada.</p>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="hechos-title">
        <h2 id="hechos-title" className="font-display text-headline-md uppercase">Cobrados hoy</h2>
        {d.items.length === 0 ? (
          <EmptyState title="Todavía nada cobrado" description="Lo que cobre el mostrador a tu nombre aparece acá." />
        ) : (
          <ul className="divide-y divide-border-subtle overflow-hidden rounded-2xl bg-surface text-text-main">
            {d.items.map((it, i) => (
              <li key={i} className="flex items-center gap-3 px-4 py-3">
                <span className="w-12 text-label-sm tabular-nums text-text-muted">{formatTime(it.at)}</span>
                <span className="flex-1">{it.qty > 1 ? `${it.qty}× ` : ""}{it.name}</span>
                <span className="num text-headline-sm">{formatGs(it.total_gs)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-label-sm text-on-blue-muted">Cuenta lo cobrado. Lo que está pendiente de cobro suma cuando se cobra.</p>
      </section>
    </main>
  );
}
