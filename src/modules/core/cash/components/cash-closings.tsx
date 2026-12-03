"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "@/components/states/states";
import { Button } from "@/components/ui/button";
import { formatDate, formatDayTime, formatTime, serviceDate } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { SalesList } from "@/modules/core/sales/components/sales-list";
import { METHOD_LABEL, PAYMENT_METHODS, useCashClosings, useCashSummary, type CashClosing } from "../client";
import { DifferenceBadge } from "./cash-difference";
import { MovementList } from "./movement-list";

/** Cierres de caja anteriores: esperado, contado y diferencia; al abrir uno, su detalle. */
export function CashClosings({ branchId }: { branchId: string }) {
  const q = useCashClosings(branchId);
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = q.data?.pages.flat() ?? [];

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-5 p-4 lg:p-6">
      <h1 className="font-display text-headline-lg uppercase">Cierres de caja</h1>
      {q.isPending ? <LoadingState rows={3} /> : q.isError && rows.length === 0 ? <ErrorState onRetry={() => q.refetch()} /> : rows.length === 0 ? (
        <EmptyState title="Todavía no hay cierres" description="Cuando cierres la caja, el resultado queda guardado acá." />
      ) : (
        <>
          <ul aria-label="Cierres de caja" className="flex flex-col gap-3">
            {rows.map((c) => (
              <ClosingItem key={c.id} closing={c} branchId={branchId} open={openId === c.id}
                onToggle={() => setOpenId(openId === c.id ? null : c.id)} />
            ))}
          </ul>
          {q.isFetchNextPageError ? <ErrorState onRetry={() => q.fetchNextPage()} /> : q.hasNextPage ? (
            <Button variant="secondary" size="touch" className="self-center" disabled={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>
              {q.isFetchingNextPage ? "Cargando…" : "Ver más cierres"}
            </Button>
          ) : null}
        </>
      )}
    </main>
  );
}

function ClosingItem({ closing: c, branchId, open, onToggle }: { closing: CashClosing; branchId: string; open: boolean; onToggle: () => void }) {
  // Una caja que cruzó la medianoche muestra también el día de apertura.
  const opened = serviceDate(c.opened_at) === serviceDate(c.closed_at) ? formatTime(c.opened_at) : formatDayTime(c.opened_at);
  return (
    <li className="overflow-hidden rounded-2xl bg-surface text-text-main">
      <button type="button" aria-expanded={open} aria-controls={`cierre-${c.id}`} onClick={onToggle}
        className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 p-4 text-left hover:bg-surface-tint lg:grid-cols-[1.4fr_1fr_1fr_auto_auto]">
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body-lg">{formatDate(c.closed_at)}{c.label ? ` · ${c.label}` : ""}</span>
          <span className="text-label-sm text-text-muted">{opened} a {formatTime(c.closed_at)}{c.closed_by ? ` · Cerró ${c.closed_by}` : ""}</span>
        </span>
        <ChevronDown aria-hidden className={cn("size-5 text-text-muted transition-transform lg:order-last", open && "rotate-180")} strokeWidth={1.75} />
        <Amount label="Esperado" value={c.expected_gs} />
        <Amount label="Contado" value={c.counted_gs} />
        <DifferenceBadge value={c.difference_gs} className="col-span-2 justify-self-start lg:col-span-1 lg:justify-self-end" />
      </button>
      {open ? (
        <div id={`cierre-${c.id}`} className="border-t border-border-subtle">
          <ClosingDetail closing={c} branchId={branchId} />
        </div>
      ) : null}
    </li>
  );
}

function Amount({ label, value }: { label: string; value: number }) {
  return (
    <span className="flex flex-col">
      <span className="text-label-sm text-text-muted">{label}</span>
      <span className="num text-headline-sm">{formatGs(value)}</span>
    </span>
  );
}

function ClosingDetail({ closing, branchId }: { closing: CashClosing; branchId: string }) {
  const q = useCashSummary(closing.id);
  if (q.isPending) return <LoadingState rows={2} className="p-4" />;
  if (q.isError) return <div className="p-4"><ErrorState onRetry={() => q.refetch()} /></div>;
  const s = q.data;
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div className="flex flex-col gap-4 px-4">
        <p className="text-body-md text-text-muted">
          {closing.opened_by ? `Abrió ${closing.opened_by} con ` : "Abrió con "}{formatGs(s.opening_gs)} · {s.sales_count} {s.sales_count === 1 ? "venta" : "ventas"}
        </p>
        {closing.note ? <p className="rounded-xl bg-neutral-bg px-4 py-3 text-body-md"><span className="text-text-muted">Nota: </span>{closing.note}</p> : null}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {PAYMENT_METHODS.map((m) => (
            <div key={m} className="rounded-xl bg-surface-tint p-3">
              <dt className="text-label-sm text-text-muted">{METHOD_LABEL[m]}</dt>
              <dd className="num text-headline-sm">{formatGs(s.by_method[m] ?? 0)}</dd>
            </div>
          ))}
        </dl>
        <MovementList movements={s.movements} canVoid={false} />
      </div>
      <SalesList branchId={branchId} sessionId={closing.id} canVoid={false} live={false} />
    </div>
  );
}
