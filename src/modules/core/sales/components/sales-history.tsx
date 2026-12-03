"use client";

import { useState } from "react";
import { DayPicker } from "@/components/day-picker";
import { EmptyState, ErrorState, LoadingState } from "@/components/states/states";
import { Button } from "@/components/ui/button";
import { formatLongDay, serviceDate } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { METHOD_LABEL, PAYMENT_METHODS } from "@/modules/core/cash/client";
import { useSales } from "../client";
import { filterSales, NO_FILTERS, staffInSales, summarizeSales, type SaleFilters } from "../history";
import { SaleRows } from "./sale-rows";

const selectClass = "h-12 w-full min-w-0 rounded-xl bg-surface px-2 sm:px-3 text-body-md text-text-main sm:w-auto sm:min-w-44";

/** Ventas de un día con filtros y detalle. Los totales son del día completo; los filtros achican la lista. */
export function SalesHistory({ branchId, canVoid }: { branchId: string; canVoid: boolean }) {
  const today = serviceDate();
  const [day, setDay] = useState(today);
  const [filters, setFilters] = useState<SaleFilters>(NO_FILTERS);
  const q = useSales(branchId, { day }, day === today);
  const all = q.data ?? [];
  const rows = filterSales(all, filters);
  const sum = summarizeSales(all);
  const filtered = Boolean(filters.staffId || filters.method || filters.status);

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-5 p-4 lg:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-headline-lg uppercase">Ventas del día</h1>
          <p className="text-body-md text-on-blue-muted first-letter:uppercase">{formatLongDay(day)}</p>
        </div>
        {/* Al cambiar de día se limpian los filtros: el barbero elegido puede no tener ventas ese día. */}
        <DayPicker day={day} onChange={(d) => { setDay(d); setFilters(NO_FILTERS); }} />
      </header>

      {q.isPending ? <LoadingState rows={4} /> : q.isError ? <ErrorState onRetry={() => q.refetch()} /> : all.length === 0 ? (
        <EmptyState title="No hubo ventas ese día" description="Elegí otro día con las flechas o el calendario." />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[["Cobrado", formatGs(sum.total)], ["Ventas", String(sum.count)], ["Promedio por venta", sum.average === null ? "—" : formatGs(sum.average)], ["Anuladas", String(sum.voided)]].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-surface p-4 text-text-main"><dt className="text-label-lg text-text-muted">{k}</dt><dd className="num text-headline-lg">{v}</dd></div>
            ))}
          </dl>

          <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <select aria-label="Barbero" className={selectClass} value={filters.staffId} onChange={(e) => setFilters({ ...filters, staffId: e.target.value })}>
              <option value="">Barbero</option>
              {staffInSales(all).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select aria-label="Medio de pago" className={selectClass} value={filters.method} onChange={(e) => setFilters({ ...filters, method: e.target.value as SaleFilters["method"] })}>
              <option value="">Pago</option>
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
            </select>
            <select aria-label="Estado" className={selectClass} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value as SaleFilters["status"] })}>
              <option value="">Estado</option>
              <option value="completed">Cobradas</option>
              <option value="voided">Anuladas</option>
            </select>
            {filtered ? (
              <span className="col-span-3 flex items-center gap-2 text-label-lg text-on-blue-muted">
                <span role="status">{rows.length} de {all.length}</span>
                <Button variant="ghost" size="touch" className="text-on-app-bg hover:bg-app-bg-elevated hover:text-on-app-bg" onClick={() => setFilters(NO_FILTERS)}>Limpiar</Button>
              </span>
            ) : null}
          </div>

          {rows.length === 0 ? <EmptyState title="Nada con esos filtros" /> : (
            <div className="rounded-2xl bg-surface px-4 py-1 text-text-main">
              <SaleRows sales={rows} canVoid={canVoid} label="Ventas del día" />
            </div>
          )}
        </>
      )}
    </main>
  );
}
