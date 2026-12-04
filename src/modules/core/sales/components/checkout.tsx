"use client";

import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Banknote, CreditCard, Minus, Plus, QrCode, Receipt, Split, ArrowLeftRight, X } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingState } from "@/components/states/states";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { METHOD_LABEL, PAYMENT_METHODS } from "@/modules/core/cash/client";
import { queueErrorMessage, queueKey, useQueue } from "@/modules/core/queue/client";
import type { QueueVisit } from "@/modules/core/queue/types";
import { addLine, cartTotal, changeOf, paymentError, setQty } from "../cart";
import type { CartLine, CatalogItem, PaymentRow } from "../types";

const METHOD_ICON = { cash: Banknote, transfer: ArrowLeftRight, qr: QrCode, card: CreditCard } as const;
type Selection = { kind: "visit"; visit: QueueVisit } | { kind: "walkin" } | null;

export function Checkout({ branchId, catalog, staff, initialVisitId }: {
  branchId: string;
  catalog: CatalogItem[];
  staff: { id: string; name: string }[];
  initialVisitId: string | null;
}) {
  const queue = useQueue(branchId);
  if (queue.isPending) return <LoadingState className="p-6" />;
  if (queue.isError) return <div className="p-6"><ErrorState onRetry={() => queue.refetch()} /></div>;
  const pending = queue.data.visits.filter((v) => v.status === "pending_payment");
  const initial = initialVisitId ? pending.find((v) => v.id === initialVisitId) ?? null : null;
  return <CheckoutInner branchId={branchId} catalog={catalog} staff={staff} pending={pending}
    initial={initial ? { kind: "visit", visit: initial } : null} />;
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

function CheckoutInner({ branchId, catalog, staff, pending, initial }: {
  branchId: string;
  catalog: CatalogItem[];
  staff: { id: string; name: string }[];
  pending: QueueVisit[];
  initial: Selection;
}) {
  const qc = useQueryClient();
  const router = useRouter();
  const [selection, setSelection] = useState<Selection>(initial);
  const [lines, setLines] = useState<CartLine[]>(initial?.kind === "visit" ? linesFromVisit(initial.visit, catalog) : []);
  const [doer, setDoer] = useState<string | null>(initial?.kind === "visit" ? initial.visit.served_by_staff_id : null);
  const [split, setSplit] = useState(false);
  const [rows, setRows] = useState<PaymentRow[]>([{ method: "cash", amountGs: null, tenderedGs: null }]);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());

  const total = cartTotal(lines);
  // Pago simple: el monto es siempre el total. Dividido: la segunda fila completa lo que falta.
  const effectiveRows: PaymentRow[] = useMemo(() => {
    if (!split) return [{ ...rows[0], amountGs: total }];
    const first = rows[0].amountGs ?? 0;
    return [rows[0], { ...(rows[1] ?? { method: "transfer", tenderedGs: null }), amountGs: Math.max(0, total - first) }];
  }, [split, rows, total]);
  const error = selection ? paymentError(total, effectiveRows) : null;
  const change = changeOf(effectiveRows);
  const staffName = (id: string | null) => staff.find((s) => s.id === id)?.name;

  function select(next: Selection) {
    setSelection(next);
    setLines(next?.kind === "visit" ? linesFromVisit(next.visit, catalog) : []);
    setDoer(next?.kind === "visit" ? next.visit.served_by_staff_id : null);
    setSplit(false);
    setRows([{ method: "cash", amountGs: null, tenderedGs: null }]);
    setRequestId(crypto.randomUUID());
  }

  const charge = useMutation({
    mutationFn: async () => {
      const { data, error } = await createClient().rpc("complete_sale", {
        _branch: branchId,
        _client_request_id: requestId,
        _visit: selection?.kind === "visit" ? selection.visit.id : undefined,
        _items: lines.map((l) => ({ type: l.type, id: l.id, qty: l.qty, staff_id: l.staffId })),
        _payments: effectiveRows.map((r) => ({ method: r.method, amount: r.amountGs, tendered: r.method === "cash" ? r.tenderedGs : null })),
      });
      if (error) throw error;
      return data as { total_gs: number; change_gs: number };
    },
    onSuccess: (data) => {
      const who = selection?.kind === "visit" ? `#${selection.visit.ticket_no} ${selection.visit.customer_name}` : "Venta suelta";
      toast.success(`Cobrado ${who} · ${formatGs(data.total_gs)}`, {
        description: data.change_gs > 0 ? `Vuelto: ${formatGs(data.change_gs)}` : undefined,
        duration: 8000,
      });
      select(null);
      qc.invalidateQueries({ queryKey: queueKey(branchId) });
      qc.invalidateQueries({ queryKey: ["nav"] });
      router.refresh(); // stock de productos
    },
    onError: (e: { code?: string; message: string }) => toast.error(queueErrorMessage(e)),
  });

  return (
    <main className="grid flex-1 items-start gap-6 p-4 pb-28 lg:grid-cols-[minmax(0,1fr)_420px] lg:p-6 lg:pb-6">
      <div className="flex flex-col gap-5">
        <section aria-labelledby="pendientes-title" className="flex flex-col gap-3">
          <h1 id="pendientes-title" className="font-display text-headline-lg uppercase">Para cobrar</h1>
          <div className="flex flex-wrap gap-2">
            {pending.map((v) => (
              <button key={v.id} type="button" aria-pressed={selection?.kind === "visit" && selection.visit.id === v.id}
                onClick={() => select({ kind: "visit", visit: v })}
                className={cn("flex min-h-14 items-center gap-3 rounded-xl border px-4 text-left",
                  selection?.kind === "visit" && selection.visit.id === v.id ? "border-2 border-primary bg-surface text-text-main" : "border-app-border bg-app-bg-elevated")}>
                <span className="num text-headline-md">#{v.ticket_no}</span>
                <span className="flex flex-col">
                  <span className="text-body-md">{v.customer_name}</span>
                  <span className="text-label-sm opacity-80">{staffName(v.served_by_staff_id)}</span>
                </span>
              </button>
            ))}
            <button type="button" aria-pressed={selection?.kind === "walkin"} onClick={() => select({ kind: "walkin" })}
              className={cn("flex min-h-14 items-center gap-2 rounded-xl border border-dashed px-4",
                selection?.kind === "walkin" ? "border-2 border-solid border-primary bg-surface text-text-main" : "border-app-border")}>
              <Receipt className="size-5" strokeWidth={1.75} /> Venta suelta
            </button>
          </div>
          {pending.length === 0 && !selection ? (
            <p className="text-body-md text-on-blue-muted">No hay turnos esperando cobro. Podés hacer una venta suelta.</p>
          ) : null}
        </section>

        {selection ? (
          <section aria-label="Agregar al ticket" className="flex flex-col gap-5 rounded-2xl bg-surface p-5 text-text-main">
            <div className="flex flex-col gap-3">
              <h2 className="font-display text-headline-md uppercase">1. ¿Quién lo hizo?</h2>
              <div className="flex flex-wrap gap-2">
                {[{ id: null as string | null, name: "Nadie / mostrador" }, ...staff].map((s) => (
                  <button key={s.id ?? "none"} type="button" aria-pressed={doer === s.id} onClick={() => setDoer(s.id)}
                    className={cn("h-12 rounded-xl border px-4 text-body-md",
                      doer === s.id ? "border-2 border-primary bg-surface-tint text-primary" : "border-border-subtle")}>
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-3 border-t border-border-subtle pt-5">
              <h2 className="font-display text-headline-md uppercase">2. Tocar para sumar</h2>
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
                {catalog.map((c) => {
                  const inCart = lines.filter((l) => l.type === "product" && l.id === c.id).reduce((n, l) => n + l.qty, 0);
                  const noStock = c.stock !== null && c.stock - inCart <= 0;
                  return (
                    <button key={`${c.type}:${c.id}`} type="button" disabled={noStock} aria-label={`Sumar ${c.name}`}
                      onClick={() => setLines((ls) => addLine(ls, { type: c.type, id: c.id, name: c.name, unitPriceGs: c.priceGs, staffId: doer }))}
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
            </div>
          </section>
        ) : (
          <EmptyState title="Elegí qué cobrar" description="Tocá un turno de la lista o «Venta suelta»." />
        )}
      </div>

      <section aria-label="Detalle de cuenta"
        className="flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main lg:sticky lg:top-4 lg:max-h-[calc(100dvh-11.5rem)]">
        <header className="flex items-baseline justify-between border-b border-border-subtle pb-3">
          <h2 className="font-display text-headline-md uppercase">Detalle de cuenta</h2>
          <span className="text-label-sm text-text-muted">{lines.reduce((n, l) => n + l.qty, 0)} ítems</span>
        </header>
        <ul className="-mx-1 flex min-h-24 flex-1 flex-col overflow-y-auto px-1">
          {lines.length === 0 ? <li className="py-4 text-center text-body-md text-text-muted">Todavía no hay nada.</li> : null}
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

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-label-lg">Medio de pago</span>
            <button type="button" className="flex items-center gap-1 text-label-lg text-primary" aria-pressed={split}
              onClick={() => { setSplit((s) => !s); setRows((r) => [r[0], r[1] ?? { method: "transfer", amountGs: null, tenderedGs: null }]); }}>
              <Split className="size-4" /> {split ? "Un solo pago" : "Dividir pago"}
            </button>
          </div>
          {effectiveRows.map((r, i) => (
            <div key={i} className="flex flex-col gap-2">
              {split && i === 1 ? (
                <p className="text-label-sm text-text-muted">Resto: <strong className="num text-text-main">{formatGs(r.amountGs ?? 0)}</strong></p>
              ) : null}
              <div role="radiogroup" aria-label={split ? `Pago ${i + 1}` : "Medio de pago"} className="grid grid-cols-4 gap-2">
                {PAYMENT_METHODS.map((m) => {
                  const Icon = METHOD_ICON[m];
                  return (
                    <button key={m} type="button" role="radio" aria-checked={r.method === m}
                      onClick={() => setRows((rs) => { const n = [...rs]; n[i] = { ...(n[i] ?? r), method: m, tenderedGs: null }; return n; })}
                      className={cn("flex h-12 flex-col items-center justify-center rounded-xl border text-label-sm",
                        r.method === m ? "border-primary bg-primary text-primary-foreground" : "border-border-subtle bg-surface-tint")}>
                      <Icon className="size-4" strokeWidth={1.75} /> {METHOD_LABEL[m]}
                    </button>
                  );
                })}
              </div>
              <div className={cn("grid grid-cols-2 gap-2", !(split && i === 0) && r.method !== "cash" && "hidden")}>
                {split && i === 0 ? (
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="pay-amount-0" className="text-label-sm">Monto del primer pago</Label>
                    <MoneyInput id="pay-amount-0" value={rows[0].amountGs} onChange={(v) => setRows((rs) => [{ ...rs[0], amountGs: v }, ...rs.slice(1)])} />
                  </div>
                ) : null}
                {r.method === "cash" ? (
                  <div className="flex flex-col gap-1">
                    <Label htmlFor={`pay-tendered-${i}`} className="text-label-sm">Recibido (opcional)</Label>
                    <MoneyInput id={`pay-tendered-${i}`} value={rows[i]?.tenderedGs ?? null}
                      onChange={(v) => setRows((rs) => { const n = [...rs]; n[i] = { ...(n[i] ?? r), tenderedGs: v }; return n; })} />
                  </div>
                ) : null}
              </div>
            </div>
          ))}
          {change > 0 ? <p className="rounded-xl bg-success-bg px-4 py-2 text-body-md text-on-success-bg">Vuelto: <strong className="num">{formatGs(change)}</strong></p> : null}
          {error && lines.length > 0 ? <p className="text-label-sm text-danger">{error}</p> : null}
        </div>

        <div className="fixed inset-x-0 bottom-[var(--bottom-nav-h,0px)] z-30 bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgb(0_0_0/0.08)] lg:static lg:mt-auto lg:p-0 lg:shadow-none">
          <Button size="touch-lg" className="w-full" disabled={!selection || error !== null || charge.isPending} onClick={() => charge.mutate()}>
            Confirmar cobro · {formatGs(total)}
          </Button>
        </div>
      </section>
    </main>
  );
}

