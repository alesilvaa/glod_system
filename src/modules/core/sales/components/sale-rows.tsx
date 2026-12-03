"use client";

import { useState } from "react";
import { Ban, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { ReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatDayTime, formatTime } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { METHOD_LABEL, useCashAction } from "@/modules/core/cash/client";
import { changeGiven, saleTitle, type Sale } from "../history";

const qtyName = (i: Sale["items"][number]) => (i.qty > 1 ? `${i.qty}× ${i.name}` : i.name);

/** Lista de ventas: tocar una abre el detalle. Anular solo con la caja abierta (dueño/encargado). */
export function SaleRows({ sales, canVoid, label }: { sales: Sale[]; canVoid: boolean; label: string }) {
  const action = useCashAction();
  const [detailId, setDetailId] = useState<string | null>(null);
  const [voiding, setVoiding] = useState<Sale | null>(null);
  // Por id: si la lista se refresca (o la venta se anula), el detalle muestra lo último.
  const detail = sales.find((s) => s.id === detailId) ?? null;

  return (
    <>
      <ul aria-label={label} className="divide-y divide-border-subtle">
        {sales.map((s) => {
          const voided = s.status === "voided";
          return (
            <li key={s.id} className="flex items-center gap-1">
              <button type="button" onClick={() => setDetailId(s.id)} aria-label={`Ver ${saleTitle(s)} · ${formatGs(s.total_gs)}`}
                className={cn("flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-lg py-3 text-left hover:bg-surface-tint", voided && "opacity-60")}>
                <span className="w-11 shrink-0 text-label-sm tabular-nums text-text-muted">{formatTime(s.created_at)}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body-md">{saleTitle(s)} · {s.items.map(qtyName).join(", ")}</span>
                  <span className="truncate text-label-sm text-text-muted">
                    {voided ? `Anulada: ${s.void_reason}` : s.payments.map((p) => `${METHOD_LABEL[p.method]} ${formatGs(p.amount_gs)}`).join(" + ")}
                  </span>
                </span>
                <span className={cn("num shrink-0 text-headline-sm sm:text-headline-md", voided && "line-through")}>{formatGs(s.total_gs)}</span>
                <ChevronRight aria-hidden className="hidden size-5 shrink-0 text-text-muted sm:block" strokeWidth={1.75} />
              </button>
              {canVoid && !voided && s.cash_open ? (
                <Button variant="ghost" size="touch" className="px-3" aria-label={`Anular venta de ${formatGs(s.total_gs)}`} onClick={() => setVoiding(s)}>
                  <Ban strokeWidth={1.75} /> <span className="hidden sm:inline">Anular</span>
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>

      <Dialog open={detail !== null} onOpenChange={(o) => !o && setDetailId(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl text-text-main sm:max-w-lg">
          {detail ? <SaleDetail sale={detail} canVoid={canVoid} /> : null}
        </DialogContent>
      </Dialog>

      <ReasonDialog key={voiding?.id ?? "none"} open={voiding !== null} title="Anular venta" placeholder="Ej. Cobro duplicado"
        description={voiding ? `${formatGs(voiding.total_gs)}. Se devuelve el stock${voiding.ticket_no !== null ? " y el turno vuelve a quedar pendiente de cobro" : ""}.` : ""}
        pending={action.isPending} onClose={() => setVoiding(null)}
        onConfirm={(reason) => voiding && action.mutate({ fn: "void_sale", args: { _sale: voiding.id, _reason: reason } }, {
          onSuccess: () => { toast.success("Venta anulada"); setVoiding(null); },
        })} />
    </>
  );
}

function SaleDetail({ sale, canVoid }: { sale: Sale; canVoid: boolean }) {
  const voided = sale.status === "voided";
  const change = changeGiven(sale);
  return (
    <>
      <div className="flex flex-col gap-1 pr-10">
        <DialogTitle className="font-display text-headline-md uppercase">{saleTitle(sale)}</DialogTitle>
        <DialogDescription>
          {formatDayTime(sale.created_at)}{sale.charged_by ? ` · Cobró ${sale.charged_by}` : ""}{sale.cash_label ? ` · Caja ${sale.cash_label}` : ""}
        </DialogDescription>
      </div>
      {voided ? (
        <p className="rounded-xl bg-danger-bg px-4 py-3 text-body-md text-on-danger-bg">
          Anulada{sale.voided_at ? ` el ${formatDayTime(sale.voided_at)}` : ""}{sale.voided_by ? ` por ${sale.voided_by}` : ""}: {sale.void_reason}
        </p>
      ) : null}
      <ul aria-label="Ítems de la venta" className="divide-y divide-border-subtle">
        {sale.items.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-3 py-3">
            <span className="flex min-w-0 flex-col">
              <span className="text-body-md">{qtyName(i)}</span>
              <span className="text-label-sm text-text-muted">
                {[i.staff, i.qty > 1 ? `${formatGs(i.unit_price_gs)} c/u` : null].filter(Boolean).join(" · ") || "Sin barbero"}
              </span>
            </span>
            <span className="num shrink-0 text-headline-sm">{formatGs(i.total_gs)}</span>
          </li>
        ))}
      </ul>
      <dl className="flex flex-col gap-2 rounded-xl bg-surface-tint p-4 text-body-md">
        {sale.payments.map((p) => (
          <div key={p.id} className="flex justify-between gap-3">
            <dt>{METHOD_LABEL[p.method]}{p.tendered_gs !== null ? <span className="text-text-muted"> (recibido {formatGs(p.tendered_gs)})</span> : null}</dt>
            <dd className="num">{formatGs(p.amount_gs)}</dd>
          </div>
        ))}
        {change > 0 ? <div className="flex justify-between gap-3 text-text-muted"><dt>Vuelto</dt><dd className="num">{formatGs(change)}</dd></div> : null}
        <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-2">
          <dt className="text-label-lg">Total</dt>
          <dd className={cn("num text-headline-lg text-primary", voided && "line-through")}>{formatGs(sale.total_gs)}</dd>
        </div>
      </dl>
      {canVoid && !voided && !sale.cash_open ? (
        <p className="text-label-sm text-text-muted">La caja de esta venta ya cerró: no se puede anular.</p>
      ) : null}
    </>
  );
}
