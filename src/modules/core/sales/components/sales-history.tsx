"use client";

import { useState } from "react";
import { DayPicker } from "@/components/day-picker";
import { FilterSelect } from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page-header";
import { formatLongDay, serviceDate } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { METHOD_LABEL, PAYMENT_METHODS } from "@/modules/core/cash/client";
import { useSales } from "../client";
import { filterSales, NO_FILTERS, staffInSales, summarizeSales, type SaleFilters } from "../history";
import { SalesTable } from "./sales-table";

/** Ventas de un día con filtros y detalle. Los totales son del día completo; los filtros achican la tabla. */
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
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-5 p-4 lg:p-8">
      {/* Al cambiar de día se limpian los filtros: el barbero elegido puede no tener ventas ese día. */}
      <PageHeader title="Ventas del día" description={<span className="first-letter:uppercase">{formatLongDay(day)}</span>}
        actions={<DayPicker day={day} onChange={(d) => { setDay(d); setFilters(NO_FILTERS); }} />} />

      {all.length > 0 ? (
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[["Cobrado", formatGs(sum.total)], ["Ventas", String(sum.count)], ["Promedio por venta", sum.average === null ? "—" : formatGs(sum.average)], ["Anuladas", String(sum.voided)]].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-surface p-4 text-text-main"><dt className="text-label-lg text-text-muted">{k}</dt><dd className="num text-headline-lg">{v}</dd></div>
          ))}
        </dl>
      ) : null}

      <SalesTable sales={rows} total={all.length} canVoid={canVoid} label="Ventas del día"
        status={q.isPending ? "loading" : q.isError ? "error" : "ready"} onRetry={() => q.refetch()}
        filtered={filtered} onClearFilters={() => setFilters(NO_FILTERS)}
        toolbar={all.length > 0 ? (
          <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto">
            <FilterSelect label="Barbero" value={filters.staffId} onChange={(v) => setFilters({ ...filters, staffId: v })}
              options={[{ value: "", label: "Barbero" }, ...staffInSales(all).map((s) => ({ value: s.id, label: s.name }))]} />
            <FilterSelect label="Medio de pago" value={filters.method} onChange={(v) => setFilters({ ...filters, method: v as SaleFilters["method"] })}
              options={[{ value: "", label: "Pago" }, ...PAYMENT_METHODS.map((m) => ({ value: m, label: METHOD_LABEL[m] }))]} />
            <FilterSelect label="Estado" value={filters.status} onChange={(v) => setFilters({ ...filters, status: v as SaleFilters["status"] })}
              options={[{ value: "", label: "Estado" }, { value: "completed", label: "Cobradas" }, { value: "voided", label: "Anuladas" }]} />
          </div>
        ) : null}
        empty={filtered
          ? { title: "Nada coincide con los filtros", description: "Probá con otro barbero o medio de pago, o limpiá los filtros." }
          : { title: "No hubo ventas ese día", description: "Elegí otro día con las flechas o el calendario." }} />
    </main>
  );
}
