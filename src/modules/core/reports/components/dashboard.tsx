import Link from "next/link";
import { CheckCircle2, Download } from "lucide-react";
import { LockBadge } from "@/components/states/locked";
import { EmptyState } from "@/components/states/states";
import { cn } from "@/lib/utils";
import { formatDayMonth } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { deltaPct, pct, PERIODS, type PeriodParam, type Report } from "../types";
import { RevenueChart } from "./revenue-chart";

type Cash = { label: string | null; byMethod: Record<"cash" | "transfer" | "qr" | "card", number>; expectedGs: number } | null;

const PERIOD_LABEL: Record<PeriodParam, string> = { dia: "Hoy", semana: "Semana", mes: "Mes" };
const REV_LABEL: Record<PeriodParam, string> = { dia: "Ingresos hoy", semana: "Ingresos de la semana", mes: "Ingresos del mes" };

/** Panel del dueño (5.1 / 5.5). Server Component: solo el gráfico es cliente. */
export function Dashboard({ report, period, scope, multiBranch, branchName, today, cash, features, ownerView = true }: {
  report: Report;
  period: PeriodParam;
  scope: "sucursal" | "todas";
  multiBranch: boolean;
  branchName: string;
  today: string;
  cash: Cash;
  /** Funciones del plan que cambian este panel. */
  features: { advanced: boolean; export: boolean; multiBranch: boolean; goals: boolean };
  /** Dueño: período, alcance, exportar y metas. El encargado ve solo el día de su sucursal. */
  ownerView?: boolean;
}) {
  const r = report;
  const delta = deltaPct(r.revenue_gs, r.prev_revenue_gs);
  const goalPct = pct(r.revenue_gs, r.branch_goal_gs);
  const ticket = r.sales_count > 0 ? Math.round(r.revenue_gs / r.sales_count) : 0;
  const servicesShare = pct(r.services_gs, r.services_gs + r.products_gs);
  const href = (p: PeriodParam, s = scope) => `/panel?periodo=${p}&alcance=${s}`;
  const range = r.from === r.to ? formatDayMonth(`${r.from}T12:00:00`) : `${formatDayMonth(`${r.from}T12:00:00`)} al ${formatDayMonth(`${r.to}T12:00:00`)}`;

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-headline-lg uppercase">{ownerView ? "Reportes y metas" : "Resumen del día"}</h1>
          <p className="text-body-md text-on-blue-muted">{range} · {scope === "todas" ? "Todas las sucursales" : branchName}</p>
        </div>
        {ownerView ? (
        <div className="flex flex-wrap items-center gap-2">
          {multiBranch ? (
            <nav aria-label="Alcance" className="flex gap-1 rounded-xl border border-app-border bg-app-bg-elevated p-1">
              {(["sucursal", "todas"] as const).map((s) => s === "todas" && !features.multiBranch ? (
                <Link key={s} href="/panel/plan" title="Disponible en el plan Multi"
                  className="flex h-10 items-center gap-1 rounded-lg px-3 text-label-lg text-on-blue-muted">Todas <LockBadge plan="Multi" /></Link>
              ) : (
                <Link key={s} href={href(period, s)} aria-current={scope === s ? "page" : undefined}
                  className={cn("flex h-10 items-center rounded-lg px-3 text-label-lg", scope === s ? "bg-surface text-primary" : "text-on-app-bg")}>
                  {s === "sucursal" ? "Esta sucursal" : "Todas"}
                </Link>
              ))}
            </nav>
          ) : null}
          <nav aria-label="Período" className="flex gap-1 rounded-xl border border-app-border bg-app-bg-elevated p-1">
            {(Object.keys(PERIODS) as PeriodParam[]).map((p) => p !== "dia" && !features.advanced ? (
              <Link key={p} href="/panel/plan" title="Disponible en el plan Pro"
                className="flex h-10 items-center gap-1 rounded-lg px-3 text-label-lg text-on-blue-muted">{PERIOD_LABEL[p]} <LockBadge /></Link>
            ) : (
              <Link key={p} href={href(p)} aria-current={period === p ? "page" : undefined}
                className={cn("flex h-10 items-center rounded-lg px-4 text-label-lg", period === p ? "bg-surface text-primary" : "text-on-app-bg")}>
                {PERIOD_LABEL[p]}
              </Link>
            ))}
          </nav>
          {features.export ? (
            <a href={`/panel/exportar?periodo=${period}&alcance=${scope}`} download
              className="flex h-12 items-center gap-2 rounded-xl border border-app-border px-4 text-label-lg hover:bg-app-bg-elevated">
              <Download className="size-4" strokeWidth={1.75} /> Exportar CSV
            </a>
          ) : (
            <Link href="/panel/plan" title="Disponible en el plan Pro"
              className="flex h-12 items-center gap-2 rounded-xl border border-app-border px-4 text-label-lg text-on-blue-muted">
              <Download className="size-4" strokeWidth={1.75} /> Exportar <LockBadge />
            </Link>
          )}
        </div>
        ) : null}
      </header>

      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Tile label={REV_LABEL[period]} value={formatGs(r.revenue_gs)} accent
          badge={delta === null || !ownerView ? null : `${delta > 0 ? "+" : ""}${delta}%`} badgeGood={delta !== null && delta >= 0}
          note={goalPct !== null ? `Meta: ${goalPct}%` : !ownerView ? "Cobrado hoy en esta sucursal"
            : r.prev_revenue_gs > 0 ? `Antes: ${formatGs(r.prev_revenue_gs)}` : "Sin datos del período anterior"} />
        <Tile label="Servicios hechos" value={String(r.services_count)} note={`Ticket prom. ${formatGs(ticket)}`} />
        <Tile label="Productos vendidos" value={String(r.products_count)} note={`${formatGs(r.products_gs)} en tienda`} />
        <Tile label="Espera promedio" value={r.avg_wait_min === null ? "—" : `${r.avg_wait_min} min`}
          note={period === "dia" ? `${r.waiting_now} ${r.waiting_now === 1 ? "cliente" : "clientes"} en fila ahora` : "Desde que llega hasta que lo llaman"} />
      </section>

      <div className={cn("grid gap-6", ownerView && "lg:grid-cols-[2fr_1fr]")}>
        {/* Los días anteriores son del dueño: el encargado ve solo hoy. */}
        {ownerView ? (
        <section aria-labelledby="chart-title" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="chart-title" className="font-display text-headline-md uppercase">
              {period === "dia" ? "Ingresos últimos 7 días" : "Ingresos por día"}
            </h2>
            <span className="text-label-lg text-text-muted">Total: {formatGs(r.daily.reduce((n, d) => n + d.revenue_gs, 0))}</span>
          </div>
          {r.daily.every((d) => d.revenue_gs === 0) ? (
            <EmptyState title="Todavía no hay ventas en este período" description="Cuando cobres, acá vas a ver cómo viene cada día." />
          ) : (
            <RevenueChart data={r.daily} today={today} />
          )}
        </section>
        ) : null}

        <section aria-labelledby="mix-title" className="flex flex-col gap-4 rounded-2xl bg-surface p-5 text-text-main">
          <h2 id="mix-title" className="font-display text-headline-md uppercase">Servicios y productos</h2>
          {servicesShare === null ? (
            <p className="text-body-md text-text-muted">Sin ventas todavía.</p>
          ) : (
            <>
              <div>
                <p className="num text-display-kpi text-primary">{servicesShare}%</p>
                <p className="text-label-lg text-text-muted">de los ingresos vienen de servicios</p>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-neutral-bg" role="meter" aria-valuenow={servicesShare} aria-valuemin={0} aria-valuemax={100} aria-label="Parte de servicios">
                <div className="h-full rounded-full bg-primary" style={{ width: `${servicesShare}%` }} />
              </div>
              <dl className="flex flex-col gap-2 border-t border-border-subtle pt-3 text-body-md">
                <div className="flex justify-between"><dt>Servicios ({r.services_count})</dt><dd className="num">{formatGs(r.services_gs)}</dd></div>
                <div className="flex justify-between"><dt>Productos ({r.products_count})</dt><dd className="num">{formatGs(r.products_gs)}</dd></div>
              </dl>
            </>
          )}
        </section>
      </div>

      <div className={cn("grid gap-6", cash && "lg:grid-cols-[3fr_2fr]")}>
        <section aria-labelledby="metas-title" className="flex flex-col gap-4 rounded-2xl bg-surface p-5 text-text-main">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="metas-title" className="font-display text-headline-md uppercase">Equipo {PERIOD_LABEL[period].toLowerCase()}</h2>
            {!ownerView ? null : features.goals
              ? <Link href="/panel/metas" className="text-label-lg text-primary">Cargar metas</Link>
              : <Link href="/panel/plan" className="flex items-center gap-1 text-label-lg text-text-muted">Metas <LockBadge /></Link>}
          </div>
          {r.by_staff.length === 0 ? (
            <p className="text-body-md text-text-muted">No hay barberos activos.</p>
          ) : (
            <ul className="flex flex-col gap-4">
              {r.by_staff.map((s) => {
                const p = pct(s.revenue_gs, s.goal_gs);
                return (
                  <li key={s.staff_id} className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-body-lg">{s.name} · <span className="text-text-muted">{s.services_count} {s.services_count === 1 ? "servicio" : "servicios"}</span></span>
                      <span className="num text-headline-sm">
                        {formatGs(s.revenue_gs)}
                        {p !== null ? <span className="text-text-muted"> ({p}%)</span> : null}
                      </span>
                    </div>
                    {s.goal_gs ? (
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-bg" role="meter" aria-label={`Meta de ${s.name}`}
                          aria-valuenow={Math.min(100, p ?? 0)} aria-valuemin={0} aria-valuemax={100}>
                          <div className={cn("h-full rounded-full", (p ?? 0) >= 100 ? "bg-success" : "bg-primary")} style={{ width: `${Math.min(100, p ?? 0)}%` }} />
                        </div>
                        {(p ?? 0) >= 100 ? <span className="flex items-center gap-1 text-label-sm text-success"><CheckCircle2 className="size-4" /> Meta cumplida</span> : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {cash ? (
          <section aria-labelledby="caja-title" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main">
            <h2 id="caja-title" className="font-display text-headline-md uppercase">Caja abierta{cash.label ? ` · ${cash.label}` : ""}</h2>
            <dl className="flex flex-col divide-y divide-border-subtle text-body-md">
              <div className="flex justify-between py-2"><dt>Efectivo</dt><dd className="num">{formatGs(cash.byMethod.cash)}</dd></div>
              <div className="flex justify-between py-2"><dt>Transferencia / QR</dt><dd className="num">{formatGs(cash.byMethod.transfer + cash.byMethod.qr)}</dd></div>
              <div className="flex justify-between py-2"><dt>Tarjeta</dt><dd className="num">{formatGs(cash.byMethod.card)}</dd></div>
              <div className="flex justify-between py-2"><dt>Efectivo esperado</dt><dd className="num text-primary">{formatGs(cash.expectedGs)}</dd></div>
            </dl>
            <Link href="/mostrador/caja" className="mt-auto flex h-12 items-center justify-center rounded-xl bg-primary text-body-md text-primary-foreground">
              Ir a la caja
            </Link>
            <Link href="/mostrador/ventas" className="flex h-12 items-center justify-center rounded-xl text-label-lg text-primary hover:bg-surface-tint">
              Ver ventas del día
            </Link>
          </section>
        ) : null}
      </div>
    </main>
  );
}

function Tile({ label, value, note, badge, badgeGood, accent }: {
  label: string;
  value: string;
  note: string;
  badge?: string | null;
  badgeGood?: boolean;
  accent?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-surface p-4 text-text-main lg:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-label-lg text-text-muted">{label}</span>
        {badge ? (
          <span className={cn("rounded-full px-2 py-0.5 text-label-sm", badgeGood ? "bg-success-bg text-on-success-bg" : "bg-danger-bg text-on-danger-bg")}>
            {badge}
          </span>
        ) : null}
      </div>
      <span className={cn("num text-display-kpi-mobile lg:text-display-kpi", accent && "text-primary")}>{value}</span>
      <span className="text-label-sm text-text-muted">{note}</span>
    </div>
  );
}
