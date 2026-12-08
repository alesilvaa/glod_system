"use client";

import { useState } from "react";
import { CheckCircle2, HandCoins, Lock, Minus, Plus, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { FormDialog } from "@/components/patterns/form-dialog";
import { PageHeader } from "@/components/patterns/page-header";
import { ErrorState, LoadingState } from "@/components/states/states";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { formatDayTime, formatTime, serviceDate } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { SalesList } from "@/modules/core/sales/components/sales-list";
import { METHOD_LABEL, PAYMENT_METHODS, useCashAction, useCashSummary } from "../client";
import { KIND_LABEL, MovementList } from "./movement-list";

/** Caja abierta: ingresos por medio de pago, movimientos, ventas del turno y cierre (1.5). */
type StockProduct = { id: string; name: string; stock: number };

export function CashView({ branchId, sessionId, canVoid, stockProducts = [] }: {
  branchId: string; sessionId: string; canVoid: boolean;
  /** Productos con control de stock (compra de mercadería). Vacío sin el plan Pro. */
  stockProducts?: StockProduct[];
}) {
  const summary = useCashSummary(sessionId);
  const action = useCashAction();
  const [counted, setCounted] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [moving, setMoving] = useState(false);

  if (summary.isPending) return <LoadingState className="p-6" />;
  if (summary.isError) return <div className="p-6"><ErrorState onRetry={() => summary.refetch()} /></div>;
  const s = summary.data;
  const difference = counted === null ? null : counted - s.expected_gs;
  const pendingBarbers = s.barber_cash.filter((b) => b.pending_gs > 0);
  const pendingTotal = pendingBarbers.reduce((n, b) => n + b.pending_gs, 0);
  const movementsNet = s.movements.filter((m) => m.voided_at === null).reduce((n, m) => n + (m.kind === "deposit" ? m.amount_gs : -m.amount_gs), 0);

  return (
    <main className="grid flex-1 grid-cols-[minmax(0,1fr)] items-start gap-6 p-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:p-6">
      <div className="flex flex-col gap-6">
        <PageHeader title={`Caja ${s.label ? `· ${s.label}` : "del turno"}`}
          description={`Apertura ${serviceDate(s.opened_at) === serviceDate() ? formatTime(s.opened_at) : formatDayTime(s.opened_at)}${s.opened_by ? ` (${s.opened_by})` : ""} · Fondo inicial ${formatGs(s.opening_gs)} · ${s.sales_count} ${s.sales_count === 1 ? "venta" : "ventas"}`}
          actions={<Button size="touch" className="bg-surface text-primary hover:bg-surface-tint" onClick={() => setMoving(true)}><Plus strokeWidth={1.75} /> Registrar movimiento</Button>} />

        {s.barber_cash.length > 0 ? (
          <section aria-labelledby="barberos-efectivo-title" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main">
            <h2 id="barberos-efectivo-title" className="flex items-center gap-2 font-display text-headline-md uppercase">
              <HandCoins className="size-5" strokeWidth={1.75} /> Efectivo en manos de barberos
            </h2>
            <p className="text-label-lg text-text-muted">Lo que cobraron en efectivo desde su celular. Ya cuenta en el esperado: recibilo antes de contar la caja.</p>
            <ul className="flex flex-col gap-2">
              {s.barber_cash.map((b) => (
                <li key={b.staff_id} className="flex items-center gap-3 rounded-xl bg-surface-tint py-2 pr-2 pl-4">
                  <span className="flex flex-1 flex-col">
                    <span className="text-body-md">{b.name}</span>
                    <span className="text-label-sm text-text-muted">Cobró {formatGs(b.collected_gs)}{b.handed_gs > 0 ? ` · entregó ${formatGs(b.handed_gs)}` : ""}</span>
                  </span>
                  {b.pending_gs > 0 ? (
                    <>
                      <span className="num text-headline-sm text-primary">{formatGs(b.pending_gs)}</span>
                      <Button size="touch" variant="secondary" disabled={action.isPending}
                        onClick={() => action.mutate({ fn: "receive_barber_cash", args: { _session: sessionId, _staff: b.staff_id, _amount_gs: b.pending_gs } },
                          { onSuccess: () => toast.success(`Recibiste ${formatGs(b.pending_gs)} de ${b.name}`) })}>
                        Recibido
                      </Button>
                    </>
                  ) : <span className="px-3 text-label-lg text-success">Entregado</span>}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="ingresos-title" className="flex flex-col gap-4 rounded-2xl bg-surface p-5 text-text-main">
          <h2 id="ingresos-title" className="font-display text-headline-md uppercase">Ingresos por medio de pago</h2>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PAYMENT_METHODS.map((m) => (
              <div key={m} className="rounded-xl bg-surface-tint p-3">
                <dt className="text-label-sm text-text-muted">{METHOD_LABEL[m]}</dt>
                <dd className={cn("num text-headline-md", m === "cash" && "text-primary")}>{formatGs(s.by_method[m] ?? 0).replace("Gs. ", "")}</dd>
              </div>
            ))}
          </dl>
          {s.movements.length ? <MovementList movements={s.movements} canVoid={canVoid} /> : (
            <p className="text-label-lg text-text-muted">Sin egresos, retiros ni ingresos. Registralos con «Registrar movimiento».</p>
          )}
        </section>

        <SalesList branchId={branchId} sessionId={sessionId} canVoid={canVoid} />
      </div>

      <section aria-labelledby="cierre-title" className="flex flex-col gap-5 rounded-2xl bg-surface p-5 text-text-main lg:sticky lg:top-6">
        <div>
          <h2 id="cierre-title" className="text-label-lg text-text-muted">Efectivo esperado en caja</h2>
          <p className="num text-display-kpi text-primary">{formatGs(s.expected_gs)}</p>
          <p className="text-label-sm text-text-muted">
            Fondo {formatGs(s.opening_gs)} + efectivo {formatGs(s.by_method.cash ?? 0)}
            {movementsNet !== 0 ? ` ${movementsNet > 0 ? "+" : "−"} movimientos ${formatGs(Math.abs(movementsNet))}` : ""}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="cash-counted" className="text-label-lg">Efectivo contado real</Label>
          <MoneyInput id="cash-counted" value={counted} onChange={setCounted} className="h-14 font-display text-headline-lg" />
        </div>
        {difference !== null ? (
          <p role="status" className={cn("flex items-center justify-between rounded-xl px-4 py-3",
            difference === 0 ? "bg-success-bg text-on-success-bg" : "bg-danger-bg text-on-danger-bg")}>
            <span className="flex items-center gap-2 text-label-lg">
              {difference === 0 ? <CheckCircle2 className="size-5" /> : <TriangleAlert className="size-5" />}
              {difference === 0 ? "Diferencia de caja" : difference < 0 ? "Falta en caja" : "Sobra en caja"}
            </span>
            <span className="num text-headline-md">{formatGs(difference)}</span>
          </p>
        ) : null}
        {difference !== null && difference !== 0 ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="cash-note" className="text-label-lg">¿Qué pasó? (opcional)</Label>
            <Input id="cash-note" maxLength={200} placeholder="Ej. Faltó anotar un vuelto" value={note} onChange={(e) => setNote(e.target.value)}
              className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
          </div>
        ) : null}
        {pendingTotal > 0 ? (
          <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger-bg px-4 py-3 text-label-lg text-on-danger-bg">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            {pendingBarbers.map((b) => `${b.name} tiene ${formatGs(b.pending_gs)}`).join(" · ")} en efectivo. Recibilo antes de contar.
          </p>
        ) : null}
        <Button size="touch-lg" disabled={counted === null || action.isPending}
          onClick={() => counted !== null && action.mutate(
            { fn: "close_cash", args: { _session: sessionId, _counted_gs: counted, _note: (difference !== 0 && note.trim()) || undefined } },
            { onSuccess: () => toast.success("Caja cerrada") },
          )}>
          <Lock strokeWidth={1.75} /> Cerrar caja
        </Button>
      </section>
      {moving ? <MovementDialog sessionId={sessionId} stockProducts={stockProducts} onClose={() => setMoving(false)} /> : null}
    </main>
  );
}

/**
 * Egreso (gastos, vales), retiro (sacar efectivo) o ingreso (sumar cambio). Con motivo.
 * Un egreso puede ser una compra de mercadería: además suma el stock de lo que entró.
 */
export function MovementDialog({ sessionId, stockProducts, onClose }: { sessionId: string; stockProducts: StockProduct[]; onClose: () => void }) {
  const action = useCashAction();
  const [kind, setKind] = useState<"expense" | "withdrawal" | "deposit">("expense");
  const [purchase, setPurchase] = useState(false);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [amount, setAmount] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const isPurchase = kind === "expense" && purchase;
  const items = Object.entries(qty).filter(([, n]) => n > 0).map(([product_id, n]) => ({ product_id, qty: n }));
  const canSubmit = amount !== null && amount > 0 && (isPurchase ? items.length > 0 : note.trim().length >= 2);
  const bump = (id: string, d: number) => setQty((q) => ({ ...q, [id]: Math.max(0, Math.min(999, (q[id] ?? 0) + d)) }));

  return (
    <FormDialog open onOpenChange={(o) => !o && onClose()} title="Registrar movimiento"
      description="Lo que entra o sale de la caja sin ser una venta." submitLabel={isPurchase ? "Guardar compra" : "Guardar"} pending={action.isPending}
      dirty={amount !== null || note !== "" || items.length > 0} canSubmit={canSubmit}
      onSubmit={() => amount !== null && (isPurchase
        ? action.mutate({ fn: "register_stock_purchase", args: { _session: sessionId, _amount_gs: amount, _note: note, _items: items } },
          { onSuccess: () => { toast.success("Compra registrada: el stock ya está sumado"); onClose(); } })
        : action.mutate({ fn: "add_cash_movement", args: { _session: sessionId, _kind: kind, _amount_gs: amount, _note: note } },
          { onSuccess: () => { toast.success("Movimiento registrado"); onClose(); } }))}>
      <div role="radiogroup" aria-label="Tipo de movimiento" className="grid grid-cols-3 gap-2">
        {(["expense", "withdrawal", "deposit"] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
            className={cn("h-12 rounded-xl border text-label-lg", kind === k ? "border-primary bg-info-bg text-on-info-bg" : "border-border-subtle")}>
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      {kind === "expense" && stockProducts.length > 0 ? (
        <label className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-surface-tint px-4 py-2">
          <span className="flex flex-col">
            <span className="text-body-md">Es compra de mercadería</span>
            <span className="text-label-sm text-text-muted">Suma al stock lo que entró.</span>
          </span>
          <Switch checked={purchase} onCheckedChange={setPurchase} aria-label="Es compra de mercadería" />
        </label>
      ) : null}
      {isPurchase ? (
        <ul aria-label="Mercadería que entró" className="flex max-h-64 flex-col divide-y divide-border-subtle overflow-y-auto rounded-xl border border-border-subtle">
          {stockProducts.map((p) => (
            <li key={p.id} className="flex items-center gap-2 px-3 py-1">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-body-md">{p.name}</span>
                <span className="text-label-sm text-text-muted">Hay {p.stock}</span>
              </span>
              <Button type="button" variant="ghost" size="icon-touch" aria-label={`Una ${p.name} menos`} disabled={!qty[p.id]} onClick={() => bump(p.id, -1)}><Minus /></Button>
              <span className="w-8 text-center tabular-nums">{qty[p.id] ?? 0}</span>
              <Button type="button" variant="ghost" size="icon-touch" aria-label={`Una ${p.name} más`} onClick={() => bump(p.id, 1)}><Plus /></Button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="mov-amount" className="text-label-lg">{isPurchase ? "Cuánto pagaste" : "Monto"}</Label>
          <MoneyInput id="mov-amount" value={amount} onChange={setAmount} autoFocus />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="mov-note" className="text-label-lg">{isPurchase ? "Proveedor o nota (opcional)" : "Motivo"}</Label>
          <Input id="mov-note" maxLength={120} placeholder={isPurchase ? "Distribuidora López" : "Insumos (cuchillas)"} value={note} onChange={(e) => setNote(e.target.value)}
            className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
        </div>
      </div>
    </FormDialog>
  );
}
