"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataColumn } from "@/components/patterns/data-table";
import { DetailSheet } from "@/components/patterns/detail-sheet";
import { PageHeader } from "@/components/patterns/page-header";
import { ErrorState, LoadingState } from "@/components/states/states";
import { Button } from "@/components/ui/button";
import { formatDate, formatDayTime, formatTime, serviceDate } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { SalesList } from "@/modules/core/sales/components/sales-list";
import { METHOD_LABEL, PAYMENT_METHODS, useCashClosings, useCashSummary, type CashClosing } from "../client";
import { DifferenceBadge } from "./cash-difference";
import { MovementList } from "./movement-list";

// Una caja que cruzó la medianoche muestra también el día de apertura.
const hours = (c: CashClosing) =>
  `${serviceDate(c.opened_at) === serviceDate(c.closed_at) ? formatTime(c.opened_at) : formatDayTime(c.opened_at)} a ${formatTime(c.closed_at)}`;
const closingLabel = (c: CashClosing) => `${formatDate(c.closed_at)}${c.label ? ` · ${c.label}` : ""}`;

/** Cierres de caja anteriores: esperado, contado y diferencia; tocar uno abre su detalle. */
export function CashClosings({ branchId }: { branchId: string }) {
  const q = useCashClosings(branchId);
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = useMemo(() => q.data?.pages.flat() ?? [], [q.data]);
  const open = rows.find((c) => c.id === openId) ?? null;

  const columns = useMemo<DataColumn<CashClosing>[]>(() => [
    { id: "closing", header: "Cierre", accessorFn: (c) => c.closed_at, sortFn: "datetime", cell: ({ row }) => closingLabel(row.original) },
    { id: "hours", header: "Horario", accessorFn: hours, enableSorting: false, cell: ({ getValue }) => <span className="tabular-nums">{getValue() as string}</span> },
    { accessorKey: "closed_by", header: "Cerró", sortUndefined: "last", cell: ({ getValue }) => (getValue() as string | null) ?? <span className="text-text-muted">—</span> },
    { accessorKey: "expected_gs", header: "Esperado", cell: ({ getValue }) => formatGs(getValue() as number), meta: { align: "right", className: "w-36" } },
    { accessorKey: "counted_gs", header: "Contado", cell: ({ getValue }) => formatGs(getValue() as number), meta: { align: "right", className: "w-36" } },
    { accessorKey: "difference_gs", header: "Diferencia", cell: ({ getValue }) => <DifferenceBadge value={getValue() as number} />, meta: { className: "w-44" } },
  ], []);

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-5 p-4 lg:p-8">
      <PageHeader title="Cierres de caja" description="Lo que había que tener, lo que se contó y la diferencia." />
      <DataTable data={rows} columns={columns} getRowId={(c) => c.id} label="Cierres de caja" initialSort={[{ id: "closing", desc: true }]}
        status={q.isPending ? "loading" : q.isError && rows.length === 0 ? "error" : "ready"} onRetry={() => q.refetch()}
        onRowClick={(c) => setOpenId(c.id)} rowLabel={(c) => `Ver cierre del ${closingLabel(c)}`}
        summary={(list) => {
          const short = list.filter((c) => c.difference_gs < 0);
          const net = list.reduce((n, c) => n + c.difference_gs, 0);
          return (
            <>
              <span>{list.length} {list.length === 1 ? "cierre" : "cierres"}</span>
              <span className="text-on-blue-muted">{short.length === 0 ? "Ninguno con faltante" : `${short.length} con faltante`}</span>
              <span className="text-on-blue-muted">Diferencia acumulada <span className="num text-on-app-bg">{formatGs(net)}</span></span>
            </>
          );
        }}
        mobileRow={(c) => (
          <>
            <span className="flex flex-wrap items-center gap-2 text-body-md">{closingLabel(c)} <DifferenceBadge value={c.difference_gs} /></span>
            <span className="text-label-sm text-text-muted">{hours(c)}{c.closed_by ? ` · Cerró ${c.closed_by}` : ""} · Contado {formatGs(c.counted_gs)}</span>
          </>
        )}
        empty={{ title: "Todavía no hay cierres", description: "Cuando cierres la caja, el resultado queda guardado acá." }} />
      {q.isFetchNextPageError ? <ErrorState onRetry={() => q.fetchNextPage()} /> : q.hasNextPage ? (
        <Button variant="secondary" size="touch" className="self-center" disabled={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>
          {q.isFetchingNextPage ? "Cargando…" : "Ver cierres más viejos"}
        </Button>
      ) : null}
      {open ? <ClosingSheet closing={open} branchId={branchId} onClose={() => setOpenId(null)} /> : null}
    </main>
  );
}

function ClosingSheet({ closing, branchId, onClose }: { closing: CashClosing; branchId: string; onClose: () => void }) {
  const q = useCashSummary(closing.id);
  return (
    <DetailSheet open onOpenChange={(o) => !o && onClose()} title={`Cierre del ${closingLabel(closing)}`}
      description={`${hours(closing)}${closing.closed_by ? ` · Cerró ${closing.closed_by}` : ""}`}>
      {q.isPending ? <LoadingState rows={2} /> : q.isError ? <ErrorState onRetry={() => q.refetch()} /> : (
        <>
          <dl className="grid grid-cols-2 gap-3">
            {[["Esperado", closing.expected_gs], ["Contado", closing.counted_gs]].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-surface-tint p-3"><dt className="text-label-sm text-text-muted">{k}</dt><dd className="num text-headline-sm">{formatGs(v as number)}</dd></div>
            ))}
            <div className="col-span-2 flex items-center justify-between gap-2 rounded-xl bg-surface-tint p-3">
              <dt className="text-label-sm text-text-muted">Diferencia</dt><dd><DifferenceBadge value={closing.difference_gs} /></dd>
            </div>
          </dl>
          <p className="text-body-md text-text-muted">
            {closing.opened_by ? `Abrió ${closing.opened_by} con ` : "Abrió con "}{formatGs(q.data.opening_gs)} · {q.data.sales_count} {q.data.sales_count === 1 ? "venta" : "ventas"}
          </p>
          {closing.note ? <p className="rounded-xl bg-neutral-bg px-4 py-3 text-body-md"><span className="text-text-muted">Nota: </span>{closing.note}</p> : null}
          <dl className="grid grid-cols-2 gap-3">
            {PAYMENT_METHODS.map((m) => (
              <div key={m} className="rounded-xl bg-surface-tint p-3">
                <dt className="text-label-sm text-text-muted">{METHOD_LABEL[m]}</dt>
                <dd className="num text-headline-sm">{formatGs(q.data.by_method[m] ?? 0)}</dd>
              </div>
            ))}
          </dl>
          <MovementList movements={q.data.movements} canVoid={false} />
          <SalesList branchId={branchId} sessionId={closing.id} canVoid={false} live={false} variant="list" />
        </>
      )}
    </DetailSheet>
  );
}
