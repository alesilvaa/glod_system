"use client";

import { useState, useTransition } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { DetailSheet } from "@/components/patterns/detail-sheet";
import { FormDialog } from "@/components/patterns/form-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/states/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDayTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { adjustStock } from "../actions";
import type { ProductRow, StockMovement } from "../types";
import { FormField, inputClass } from "./ui-bits";

export type StockKind = "purchase" | "adjust";

const REASON: Record<StockMovement["reason"], string> = {
  purchase: "Ingreso de mercadería",
  adjust: "Corrección de stock",
  sale: "Venta",
  void: "Venta anulada (vuelve al stock)",
};

const historyKey = (branchId: string, productId: string) => ["stock-history", branchId, productId] as const;

/** Ingresar mercadería (suma) o corregir el stock (lo contado reemplaza al sistema). */
export function StockDialog({ product, kind, branchName, onClose }: {
  product: ProductRow;
  kind: StockKind;
  branchName: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [pending, start] = useTransition();
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const n = Number(qty);
  const valid = qty !== "" && Number.isInteger(n) && (kind === "purchase" ? n > 0 : n >= 0);
  const after = kind === "purchase" ? product.qty + n : n;

  const submit = () => start(async () => {
    const res = await adjustStock({ productId: product.id, kind, qty: n, note: note.trim() || undefined });
    if (!res.ok) return void toast.error(res.error);
    toast.success(res.message ?? "Stock actualizado");
    qc.invalidateQueries({ queryKey: ["stock-history"] });
    onClose();
  });

  return (
    <FormDialog open onOpenChange={(o) => !o && onClose()} title={kind === "purchase" ? "Ingresar mercadería" : "Corregir stock"}
      description={`${product.name} · hoy hay ${product.qty} en ${branchName}`}
      submitLabel={kind === "purchase" ? "Sumar al stock" : "Guardar conteo"} onSubmit={submit} pending={pending}
      dirty={qty !== "" || note !== ""} canSubmit={valid}>
      <FormField id="stock-qty" label={kind === "purchase" ? "Cantidad que entra" : "Cantidad contada en el local"}
        hint={kind === "adjust" ? "Lo que contaste reemplaza lo que dice el sistema." : undefined}>
        <Input id="stock-qty" autoFocus type="number" inputMode="numeric" min={0} className={`${inputClass} w-40`} value={qty}
          onChange={(e) => setQty(e.target.value)} />
      </FormField>
      <FormField id="stock-note" label="Nota (opcional)">
        <Input id="stock-note" className={inputClass} maxLength={200} placeholder={kind === "purchase" ? "Proveedor, factura…" : "Por qué no coincidía"}
          value={note} onChange={(e) => setNote(e.target.value)} />
      </FormField>
      {valid ? (
        <p role="status" className="rounded-xl bg-info-bg px-4 py-3 text-body-md text-on-info-bg">
          Va a quedar en <strong className="num">{after}</strong>
          {kind === "adjust" && after !== product.qty ? ` (${after > product.qty ? "+" : "−"}${Math.abs(after - product.qty)})` : ""}.
        </p>
      ) : null}
    </FormDialog>
  );
}

/** Historial de movimientos de un producto en la sucursal, con acciones para mover stock. */
export function StockHistory({ product, branchId, branchName, onClose, onMove }: {
  product: ProductRow;
  branchId: string;
  branchName: string;
  onClose: () => void;
  onMove: (kind: StockKind) => void;
}) {
  const q = useQuery({
    queryKey: historyKey(branchId, product.id),
    queryFn: async () => {
      const { data, error } = await createClient().rpc("list_stock_movements", { _branch: branchId, _product: product.id });
      if (error) throw error;
      return data as StockMovement[];
    },
  });
  return (
    <DetailSheet open onOpenChange={(o) => !o && onClose()} title={product.name}
      description={`Stock en ${branchName}: ${product.qty}${product.qty <= product.minStock ? ` (mínimo ${product.minStock})` : ""}`}
      actions={(
        <>
          <Button size="touch" onClick={() => onMove("purchase")}>Ingresar mercadería</Button>
          <Button size="touch" variant="secondary" onClick={() => onMove("adjust")}>Corregir stock</Button>
        </>
      )}>
      <h3 className="text-label-lg text-text-muted">Movimientos</h3>
      {q.isPending ? <LoadingState rows={3} /> : q.isError ? <ErrorState onRetry={() => q.refetch()} /> : q.data.length === 0 ? (
        <EmptyState title="Todavía no hay movimientos" description="Ingresá mercadería para empezar a controlar el stock." />
      ) : (
        <ol aria-label="Movimientos de stock" className="flex flex-col divide-y divide-border-subtle">
          {q.data.map((m) => (
            <li key={m.id} className="flex items-start justify-between gap-3 py-3">
              <span className="flex min-w-0 flex-col">
                <span className="text-body-md">{REASON[m.reason]}{m.ticket_no !== null ? ` · turno #${m.ticket_no}` : ""}</span>
                <span className="text-label-sm text-text-muted">
                  {formatDayTime(m.created_at)}{m.by ? ` · ${m.by}` : ""}{m.note ? ` · ${m.note}` : ""}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span className={cn("num text-headline-sm", m.qty_delta > 0 ? "text-success" : "text-danger")}>
                  {m.qty_delta > 0 ? "+" : "−"}{Math.abs(m.qty_delta)}
                </span>
                <span className="text-label-sm text-text-muted">quedó {m.qty_after}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </DetailSheet>
  );
}
