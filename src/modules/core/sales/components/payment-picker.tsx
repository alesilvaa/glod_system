"use client";

import { useMemo, useState } from "react";
import { ArrowLeftRight, Banknote, CreditCard, QrCode, Split } from "lucide-react";
import { MoneyInput } from "@/components/money-input";
import { Label } from "@/components/ui/label";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { METHOD_LABEL, PAYMENT_METHODS, type PaymentMethod } from "@/modules/core/cash/methods";
import { changeOf, chargeLabel, paymentError, quickTenders } from "../cart";
import type { PaymentRow } from "../types";

const METHOD_ICON = { cash: Banknote, transfer: ArrowLeftRight, qr: QrCode, card: CreditCard } as const;
const LAST_METHOD_KEY = "glod:last-pay-method";

function lastMethod(): PaymentMethod {
  if (typeof window === "undefined") return "cash";
  const v = window.localStorage.getItem(LAST_METHOD_KEY);
  return (PAYMENT_METHODS as readonly string[]).includes(v ?? "") ? (v as PaymentMethod) : "cash";
}

/** Guarda el medio usado en este dispositivo para proponerlo la próxima vez. */
export function rememberMethod(rows: PaymentRow[]) {
  if (rows.length === 1) window.localStorage.setItem(LAST_METHOD_KEY, rows[0].method);
}

/**
 * Estado del pago: simple (el monto es el total) o dividido (el segundo completa lo que falta).
 * Arranca con el último medio usado en este dispositivo.
 */
export function usePayment(total: number) {
  const [split, setSplit] = useState(false);
  const [rows, setRows] = useState<PaymentRow[]>(() => [{ method: lastMethod(), amountGs: null, tenderedGs: null }]);
  const effectiveRows: PaymentRow[] = useMemo(() => {
    if (!split) return [{ ...rows[0], amountGs: total }];
    const first = rows[0].amountGs ?? 0;
    return [rows[0], { ...(rows[1] ?? { method: "transfer", tenderedGs: null }), amountGs: Math.max(0, total - first) }];
  }, [split, rows, total]);
  return {
    total, split, rows, effectiveRows,
    error: paymentError(total, effectiveRows),
    change: changeOf(effectiveRows),
    label: chargeLabel(total, effectiveRows, METHOD_LABEL, formatGs),
    toggleSplit: () => { setSplit((s) => !s); setRows((r) => [r[0], r[1] ?? { method: "transfer", amountGs: null, tenderedGs: null }]); },
    setMethod: (i: number, method: PaymentMethod) =>
      setRows((rs) => { const n = [...rs]; n[i] = { ...(n[i] ?? effectiveRows[i]), method, tenderedGs: null }; return n; }),
    setTendered: (i: number, v: number | null) =>
      setRows((rs) => { const n = [...rs]; n[i] = { ...(n[i] ?? effectiveRows[i]), tenderedGs: v }; return n; }),
    setFirstAmount: (v: number | null) => setRows((rs) => [{ ...rs[0], amountGs: v }, ...rs.slice(1)]),
    reset: () => { setSplit(false); setRows([{ method: lastMethod(), amountGs: null, tenderedGs: null }]); },
  };
}
export type Payment = ReturnType<typeof usePayment>;

/** Medio de pago, pago dividido, efectivo recibido (con billetes de un toque) y vuelto. */
export function PaymentPicker({ payment, idPrefix = "pay" }: { payment: Payment; idPrefix?: string }) {
  const { split, rows, effectiveRows, change, total } = payment;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-label-lg">Medio de pago</span>
        <button type="button" className="flex min-h-12 items-center gap-1 text-label-lg text-primary" aria-pressed={split} onClick={payment.toggleSplit}>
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
                <button key={m} type="button" role="radio" aria-checked={r.method === m} onClick={() => payment.setMethod(i, m)}
                  className={cn("flex h-12 flex-col items-center justify-center rounded-xl border text-label-sm",
                    r.method === m ? "border-primary bg-primary text-primary-foreground" : "border-border-subtle bg-surface-tint")}>
                  <Icon className="size-4" strokeWidth={1.75} /> {METHOD_LABEL[m]}
                </button>
              );
            })}
          </div>
          {split && i === 0 ? (
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${idPrefix}-amount-0`} className="text-label-sm">Monto del primer pago</Label>
              <MoneyInput id={`${idPrefix}-amount-0`} value={rows[0].amountGs} onChange={payment.setFirstAmount} />
            </div>
          ) : null}
          {r.method === "cash" ? (
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${idPrefix}-tendered-${i}`} className="text-label-sm">Recibido (opcional)</Label>
              <div className="flex flex-wrap gap-2">
                <div className="min-w-36 flex-1">
                  <MoneyInput id={`${idPrefix}-tendered-${i}`} value={rows[i]?.tenderedGs ?? null} onChange={(v) => payment.setTendered(i, v)} />
                </div>
                {!split ? (
                  <>
                    <TenderChip active={rows[0].tenderedGs === total} onClick={() => payment.setTendered(0, total)}>Justo</TenderChip>
                    {quickTenders(total).map((v) => (
                      <TenderChip key={v} active={rows[0].tenderedGs === v} onClick={() => payment.setTendered(0, v)}>
                        {formatGs(v).replace("Gs. ", "")}
                      </TenderChip>
                    ))}
                  </>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ))}
      {change > 0 ? (
        <p role="status" className="flex items-baseline justify-between rounded-xl bg-success-bg px-4 py-2 text-on-success-bg">
          <span className="text-body-md">Vuelto</span> <strong className="num text-headline-lg">{formatGs(change)}</strong>
        </p>
      ) : null}
    </div>
  );
}

function TenderChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick}
      className={cn("h-12 rounded-xl border px-3 text-label-lg tabular-nums",
        active ? "border-primary bg-info-bg text-on-info-bg" : "border-border-subtle bg-surface-tint")}>
      {children}
    </button>
  );
}
