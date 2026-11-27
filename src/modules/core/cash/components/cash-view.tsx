"use client";

import { useState } from "react";
import { CheckCircle2, Lock, Plus, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { ErrorState, LoadingState } from "@/components/states/states";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatTime } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { SalesList } from "@/modules/core/sales/components/sales-list";
import { METHOD_LABEL, PAYMENT_METHODS, useCashAction, useCashSummary } from "../client";

const KIND_LABEL = { expense: "Egreso", withdrawal: "Retiro", deposit: "Ingreso" } as const;

/** Caja abierta: ingresos por medio de pago, movimientos, ventas del turno y cierre (1.5). */
export function CashView({ sessionId, canVoid }: { sessionId: string; canVoid: boolean }) {
  const summary = useCashSummary(sessionId);
  const action = useCashAction();
  const [counted, setCounted] = useState<number | null>(null);

  if (summary.isPending) return <LoadingState className="p-6" />;
  if (summary.isError) return <div className="p-6"><ErrorState onRetry={() => summary.refetch()} /></div>;
  const s = summary.data;
  const difference = counted === null ? null : counted - s.expected_gs;
  const movementsNet = s.movements.reduce((n, m) => n + (m.kind === "deposit" ? m.amount_gs : -m.amount_gs), 0);

  return (
    <main className="grid flex-1 items-start gap-6 p-4 lg:grid-cols-[3fr_2fr] lg:p-6">
      <div className="flex flex-col gap-6">
        <header>
          <h1 className="font-display text-headline-lg uppercase">Caja {s.label ? `· ${s.label}` : "del turno"}</h1>
          <p className="text-body-md text-on-blue-muted">
            Apertura {formatTime(s.opened_at)} · Fondo inicial {formatGs(s.opening_gs)} · {s.sales_count} {s.sales_count === 1 ? "venta" : "ventas"}
          </p>
        </header>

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
          <MovementForm sessionId={sessionId} />
          {s.movements.length > 0 ? (
            <ul className="flex flex-col gap-2" aria-label="Movimientos de caja">
              {s.movements.map((m) => (
                <li key={m.id} className="flex items-center justify-between rounded-xl bg-neutral-bg px-4 py-3">
                  <span>{KIND_LABEL[m.kind]} · {m.note}</span>
                  <span className={cn("num text-headline-sm", m.kind === "deposit" ? "text-success" : "text-danger")}>
                    {m.kind === "deposit" ? "" : "-"}{formatGs(m.amount_gs)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <SalesList sessionId={sessionId} canVoid={canVoid} />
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
        <Button size="touch-lg" disabled={counted === null || action.isPending}
          onClick={() => counted !== null && action.mutate(
            { fn: "close_cash", args: { _session: sessionId, _counted_gs: counted } },
            { onSuccess: () => toast.success("Caja cerrada") },
          )}>
          <Lock strokeWidth={1.75} /> Cerrar caja
        </Button>
      </section>
    </main>
  );
}

function MovementForm({ sessionId }: { sessionId: string }) {
  const action = useCashAction();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"expense" | "withdrawal" | "deposit">("expense");
  const [amount, setAmount] = useState<number | null>(null);
  const [note, setNote] = useState("");

  if (!open) {
    return (
      <Button variant="secondary" size="touch" className="self-start" onClick={() => setOpen(true)}>
        <Plus strokeWidth={1.75} /> Registrar egreso o vale
      </Button>
    );
  }
  return (
    <form className="flex flex-col gap-3 rounded-xl border border-border-subtle p-4" onSubmit={(e) => {
      e.preventDefault();
      if (amount === null) return;
      action.mutate({ fn: "add_cash_movement", args: { _session: sessionId, _kind: kind, _amount_gs: amount, _note: note } }, {
        onSuccess: () => { setOpen(false); setAmount(null); setNote(""); toast.success("Movimiento registrado"); },
      });
    }}>
      <div role="radiogroup" aria-label="Tipo de movimiento" className="grid grid-cols-3 gap-2">
        {(["expense", "withdrawal", "deposit"] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
            className={cn("h-12 rounded-xl border text-label-lg", kind === k ? "border-primary bg-info-bg text-on-info-bg" : "border-border-subtle")}>
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="mov-amount" className="text-label-lg">Monto</Label>
          <MoneyInput id="mov-amount" value={amount} onChange={setAmount} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="mov-note" className="text-label-lg">Motivo</Label>
          <Input id="mov-note" maxLength={120} placeholder="Ej. Insumos (cuchillas)" value={note} onChange={(e) => setNote(e.target.value)}
            className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="touch" disabled={action.isPending || amount === null || note.trim().length < 2}>Guardar</Button>
        <Button type="button" variant="ghost" size="touch" onClick={() => setOpen(false)}>Cancelar</Button>
      </div>
    </form>
  );
}
