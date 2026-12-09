"use client";

import { useState } from "react";
import { Minus, Package, Plus, Scissors, X } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "@/components/states/states";
import { Button } from "@/components/ui/button";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { queueErrorMessage, useQueue } from "@/modules/core/queue/client";
import type { QueueVisit } from "@/modules/core/queue/types";
import { toast } from "sonner";
import { addLine, cartTotal, setQty } from "../cart";
import { chargedToast, useCharge } from "../client";
import type { CartLine, CatalogItem } from "../types";
import { PaymentPicker, rememberMethod, usePayment } from "./payment-picker";
import { QuickSaleSheet, type QuickSaleMode } from "./quick-sale-sheet";

type Props = {
  branchId: string;
  orgId: string;
  catalog: CatalogItem[];
  staff: { id: string; name: string }[];
};

export function Checkout({ initialVisitId, ...props }: Props & { initialVisitId: string | null }) {
  const queue = useQueue(props.branchId);
  if (queue.isPending) return <LoadingState className="p-6" />;
  if (queue.isError) return <div className="p-6"><ErrorState onRetry={() => queue.refetch()} /></div>;
  const pending = queue.data.visits.filter((v) => v.status === "pending_payment");
  const initial = initialVisitId ? pending.find((v) => v.id === initialVisitId) ?? null : null;
  return <CheckoutInner {...props} pending={pending} initial={initial} />;
}

function linesFromVisit(v: QueueVisit, catalog: CatalogItem[]): CartLine[] {
  let lines: CartLine[] = [];
  for (const it of v.items) {
    const type = it.service_id ? "service" : "product";
    const item = catalog.find((c) => c.type === type && c.id === (it.service_id ?? it.product_id));
    if (!item) continue;
    for (let i = 0; i < it.qty; i++) {
      lines = addLine(lines, { type, id: item.id, name: item.name, unitPriceGs: item.priceGs, staffId: v.served_by_staff_id });
    }
  }
  return lines;
}

function CheckoutInner({ branchId, orgId, catalog, staff, pending, initial }: Props & {
  pending: QueueVisit[];
  initial: QueueVisit | null;
}) {
  const [selected, setSelected] = useState<QueueVisit | null>(initial);
  const [lines, setLines] = useState<CartLine[]>(initial ? linesFromVisit(initial, catalog) : []);
  const [quick, setQuick] = useState<QuickSaleMode | null>(null);
  const total = cartTotal(lines);
  const payment = usePayment(total);
  const charge = useCharge(branchId);
  const staffName = (id: string | null) => staff.find((s) => s.id === id)?.name;
  // Un turno cobrado (desde acá, el celular del barbero u otra tablet) desaparece de la lista.
  const current = selected && pending.some((v) => v.id === selected.id) ? selected : null;

  function select(next: QueueVisit | null) {
    setSelected(next);
    setLines(next ? linesFromVisit(next, catalog) : []);
    payment.reset();
    charge.newRequest();
  }

  function confirm() {
    if (!current || payment.error) return;
    charge.mutate({ fn: "complete_sale", args: {
      _branch: branchId, _visit: current.id,
      _items: lines.map((l) => ({ type: l.type, id: l.id, qty: l.qty, staff_id: l.staffId })),
      _payments: payment.effectiveRows.map((r) => ({ method: r.method, amount: r.amountGs, tendered: r.method === "cash" ? r.tenderedGs : null })),
    } }, {
      onSuccess: (data) => {
        rememberMethod(payment.effectiveRows);
        chargedToast(`#${current.ticket_no} ${current.customer_name}`, data);
        select(null);
      },
      onError: (e) => toast.error(queueErrorMessage(e as Error & { code?: string })),
    });
  }

  const actions = (
    <div className="grid grid-cols-2 gap-3">
      <Button size="touch-lg" className="bg-surface text-primary hover:bg-surface-tint" onClick={() => setQuick("service")}>
        <Scissors strokeWidth={1.75} /> Registrar atención
      </Button>
      <Button size="touch-lg" variant="secondary" onClick={() => setQuick("product")}>
        <Package strokeWidth={1.75} /> Vender producto
      </Button>
    </div>
  );

  return (
    <main className="grid flex-1 items-start gap-6 p-4 pb-28 lg:grid-cols-[minmax(0,1fr)_420px] lg:p-6 lg:pb-6">
      <div className="flex flex-col gap-5">
        <section aria-labelledby="pendientes-title" className="flex flex-col gap-3">
          <h1 id="pendientes-title" className="font-display text-headline-lg uppercase">Para cobrar</h1>
          {pending.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {pending.map((v) => (
                <button key={v.id} type="button" aria-pressed={current?.id === v.id} onClick={() => select(v)}
                  className={cn("flex min-h-14 items-center gap-3 rounded-xl border px-4 text-left",
                    current?.id === v.id ? "border-2 border-primary bg-surface text-text-main" : "border-app-border bg-app-bg-elevated")}>
                  <span className="num text-headline-md">#{v.ticket_no}</span>
                  <span className="flex flex-col">
                    <span className="text-body-md">{v.customer_name}</span>
                    <span className="text-label-sm opacity-80">{staffName(v.served_by_staff_id)}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-body-md text-on-blue-muted">No hay turnos esperando cobro. Si atendiste sin fila, registralo acá:</p>
          )}
          {actions}
        </section>

        {current ? (
          <section aria-label="Agregar al ticket" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main">
            <h2 className="font-display text-headline-md uppercase">¿Algo más? Tocá para sumar</h2>
            <p className="text-label-lg text-text-muted">Lo que sumes queda a nombre de {staffName(current.served_by_staff_id) ?? "quien lo atendió"}.</p>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
              {catalog.map((c) => {
                const inCart = lines.filter((l) => l.type === "product" && l.id === c.id).reduce((n, l) => n + l.qty, 0);
                const noStock = c.stock !== null && c.stock - inCart <= 0;
                return (
                  <button key={`${c.type}:${c.id}`} type="button" disabled={noStock} aria-label={`Sumar ${c.name}`}
                    onClick={() => setLines((ls) => addLine(ls, { type: c.type, id: c.id, name: c.name, unitPriceGs: c.priceGs, staffId: current.served_by_staff_id }))}
                    className="flex min-h-20 flex-col items-start justify-between rounded-xl border border-border-subtle bg-surface-tint p-3 text-left transition-colors duration-100 hover:border-primary disabled:opacity-50">
                    <span className="text-body-md">{c.name}</span>
                    <span className="flex w-full items-baseline justify-between gap-2">
                      <span className="num text-headline-md text-primary">{formatGs(c.priceGs)}</span>
                      {c.stock !== null ? (
                        <span className={cn("text-label-sm", noStock ? "text-danger" : "text-text-muted")}>
                          {noStock ? "Sin stock" : `${c.stock - inCart} en stock`}
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : pending.length > 0 ? (
          <EmptyState title="Elegí qué cobrar" description="Tocá un turno de la lista." />
        ) : null}
      </div>

      <section aria-label="Detalle de cuenta"
        className={cn("flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main lg:sticky lg:top-4 lg:max-h-[calc(100dvh-11.5rem)]", !current && "max-lg:hidden")}>
        <header className="flex items-baseline justify-between border-b border-border-subtle pb-3">
          <h2 className="font-display text-headline-md uppercase">{current ? `#${current.ticket_no} ${current.customer_name}` : "Detalle de cuenta"}</h2>
          <span className="text-label-sm text-text-muted">{lines.reduce((n, l) => n + l.qty, 0)} ítems</span>
        </header>
        <ul className="-mx-1 flex min-h-16 flex-1 flex-col overflow-y-auto px-1">
          {lines.length === 0 ? <li className="py-4 text-center text-body-md text-text-muted">{current ? "Todavía no hay nada." : "Elegí un turno para cobrar."}</li> : null}
          {lines.map((l) => (
            <li key={l.key} className="flex items-center gap-2 py-1">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="line-clamp-2 text-body-md">{l.name}</span>
                <span className="text-label-sm text-text-muted">{l.type === "service" ? "Servicio" : "Producto"}{staffName(l.staffId) ? ` · ${staffName(l.staffId)}` : ""}</span>
              </div>
              {l.type === "product" ? (
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon-touch" aria-label={`Quitar una ${l.name}`} onClick={() => setLines((ls) => setQty(ls, l.key, l.qty - 1))}><Minus /></Button>
                  <span className="w-6 text-center tabular-nums">{l.qty}</span>
                  <Button variant="ghost" size="icon-touch" aria-label={`Sumar una ${l.name}`}
                    disabled={(() => { const c = catalog.find((x) => x.type === "product" && x.id === l.id); const inCart = lines.filter((x) => x.type === "product" && x.id === l.id).reduce((n, x) => n + x.qty, 0); return !!c && c.stock !== null && inCart >= c.stock; })()}
                    onClick={() => setLines((ls) => setQty(ls, l.key, l.qty + 1))}><Plus /></Button>
                </div>
              ) : null}
              <span className="num w-24 text-right text-headline-sm">{formatGs(l.unitPriceGs * l.qty)}</span>
              <Button variant="ghost" size="icon-touch" aria-label={`Sacar ${l.name}`} onClick={() => setLines((ls) => setQty(ls, l.key, 0))}><X /></Button>
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-between rounded-xl bg-surface-tint px-4 py-2">
          <span className="text-label-lg uppercase">Total a cobrar</span>
          <span className="num text-display-kpi-mobile text-primary lg:text-display-kpi">{formatGs(total)}</span>
        </div>

        {current ? <PaymentPicker payment={payment} /> : null}
        {current && payment.error && lines.length > 0 ? <p className="text-label-sm text-danger">{payment.error}</p> : null}

        <div className="fixed inset-x-0 bottom-[var(--bottom-nav-h,0px)] z-30 bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgb(0_0_0/0.08)] lg:static lg:mt-auto lg:p-0 lg:shadow-none">
          <Button size="touch-lg" className="w-full" disabled={!current || payment.error !== null || charge.isPending} onClick={confirm}>
            {current ? payment.label : "Elegí un turno para cobrar"}
          </Button>
        </div>
      </section>

      {quick ? (
        <QuickSaleSheet open onOpenChange={(o) => !o && setQuick(null)} branchId={branchId} orgId={orgId} catalog={catalog}
          staff={staff} mode={quick} canOpenCash />
      ) : null}
    </main>
  );
}
