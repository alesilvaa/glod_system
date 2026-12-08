"use client";

import { useState } from "react";
import { ChevronDown, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { FormDialog } from "@/components/patterns/form-dialog";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { CustomerMatches, PickedCustomer } from "@/modules/core/customers/components/customer-picker";
import type { CustomerMatch } from "@/modules/core/customers/schema";
import { queueErrorMessage } from "@/modules/core/queue/client";
import { addLine, cartTotal, setQty } from "../cart";
import { chargedToast, isCashClosed, useCharge } from "../client";
import type { CartLine, CatalogItem } from "../types";
import { PaymentPicker, rememberMethod, usePayment } from "./payment-picker";

export type QuickSaleMode = "service" | "product";

/**
 * Registrar una atención ya hecha y cobrarla en una sola ventana (local vacío, sin pasar por la fila).
 * Queda un turno "sin espera" + la venta, igual que si hubiera venido por la fila (register_service).
 * Modo "product": venta de productos sin barbero (antes "venta suelta").
 *
 * - `me`: el barbero que la usa desde su celular (no elige barbero, no busca clientes).
 * - `canOpenCash`: si la caja está cerrada, se abre desde acá mismo y se sigue cobrando.
 */
export function QuickSaleSheet({ open, onOpenChange, branchId, orgId, catalog, staff, mode = "service", me = null, preselectedStaffId = null, canOpenCash }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchId: string;
  orgId: string;
  catalog: CatalogItem[];
  staff: { id: string; name: string }[];
  mode?: QuickSaleMode;
  me?: string | null;
  preselectedStaffId?: string | null;
  canOpenCash: boolean;
}) {
  const services = catalog.filter((c) => c.type === "service");
  const products = catalog.filter((c) => c.type === "product");
  // Vender producto no lleva barbero (salvo que lo use un barbero desde su celular).
  const [staffId, setStaffId] = useState<string | null>(
    me ?? (mode === "service" ? preselectedStaffId ?? (staff.length === 1 ? staff[0].id : null) : null));
  const [lines, setLines] = useState<CartLine[]>([]);
  const [showProducts, setShowProducts] = useState(mode === "product");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [showPhone, setShowPhone] = useState(false);
  const [customer, setCustomer] = useState<CustomerMatch | null>(null);
  const [cashClosed, setCashClosed] = useState(false);
  const [opening, setOpening] = useState<number | null>(null);
  const [openingPending, setOpeningPending] = useState(false);

  const total = cartTotal(lines);
  const payment = usePayment(total);
  const charge = useCharge(branchId);
  const hasService = lines.some((l) => l.type === "service");
  const needsStaff = mode === "service" || hasService;
  const missing = lines.length === 0 ? "Tocá lo que le hiciste" : needsStaff && !staffId ? "Elegí quién lo atendió" : payment.error;

  const toggleService = (c: CatalogItem) =>
    setLines((ls) => (ls.some((l) => l.type === "service" && l.id === c.id)
      ? ls.filter((l) => !(l.type === "service" && l.id === c.id))
      : addLine(ls, { type: "service", id: c.id, name: c.name, unitPriceGs: c.priceGs, staffId: null })));
  const productQty = (id: string) => lines.filter((l) => l.type === "product" && l.id === id).reduce((n, l) => n + l.qty, 0);
  const changeProduct = (c: CatalogItem, delta: number) => {
    const line = lines.find((l) => l.type === "product" && l.id === c.id);
    if (!line) return delta > 0 && setLines((ls) => addLine(ls, { type: "product", id: c.id, name: c.name, unitPriceGs: c.priceGs, staffId: null }));
    setLines((ls) => setQty(ls, line.key, line.qty + delta));
  };

  function submit() {
    if (missing) return;
    const payments = payment.effectiveRows.map((r) => ({ method: r.method, amount: r.amountGs, tendered: r.method === "cash" ? r.tenderedGs : null }));
    const onSuccess = (data: Parameters<typeof chargedToast>[1]) => {
      rememberMethod(payment.effectiveRows);
      chargedToast(data.ticket_no ? `#${data.ticket_no} ${customer?.name ?? (name.trim() || "Cliente")}` : "Venta", data);
      onOpenChange(false);
    };
    const onError = (e: Error & { code?: string; hint?: string }) => {
      if (isCashClosed(e)) return setCashClosed(true);
      toast.error(queueErrorMessage(e));
    };
    if (staffId) {
      charge.mutate({ fn: "register_service", args: {
        _branch: branchId, _staff: staffId, _payments: payments,
        _items: lines.map((l) => ({ type: l.type, id: l.id, qty: l.qty })),
        ...(customer ? { _customer: customer.id } : { _customer_name: name.trim() || undefined, _customer_phone: phone.trim() || undefined }),
      } }, { onSuccess, onError });
    } else {
      charge.mutate({ fn: "complete_sale", args: {
        _branch: branchId, _payments: payments, _items: lines.map((l) => ({ type: l.type, id: l.id, qty: l.qty, staff_id: null })),
      } }, { onSuccess, onError });
    }
  }

  async function openCashAndCharge() {
    if (opening === null) return;
    setOpeningPending(true);
    const { error } = await createClient().rpc("open_cash", { _branch: branchId, _opening_gs: opening });
    setOpeningPending(false);
    if (error) return toast.error(queueErrorMessage(error));
    setCashClosed(false);
    toast.success("Caja abierta");
    submit();
  }

  const title = mode === "product" ? "Vender producto" : "Registrar atención";
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={title} size="lg"
      description={mode === "product" ? "Sin turno: solo productos." : "Ya lo atendiste: cargalo y cobralo. Queda como un turno más."}
      submitLabel={missing ?? payment.label} canSubmit={!missing && !cashClosed} pending={charge.isPending} dirty={lines.length > 0}
      onSubmit={submit}>
      {needsStaff && !me ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-label-lg">¿Quién lo atendió?</legend>
          <div className="flex flex-wrap gap-2">
            {staff.map((s) => (
              <button key={s.id} type="button" aria-pressed={staffId === s.id} onClick={() => setStaffId(s.id)}
                className={cn("h-12 rounded-xl border px-4 text-body-md",
                  staffId === s.id ? "border-2 border-primary bg-surface-tint text-primary" : "border-border-subtle")}>
                {s.name}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      {mode === "service" && services.length > 0 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-label-lg">¿Qué le hiciste?</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {services.map((c) => {
              const on = lines.some((l) => l.type === "service" && l.id === c.id);
              return (
                <button key={c.id} type="button" aria-pressed={on} onClick={() => toggleService(c)}
                  className={cn("flex min-h-16 flex-col items-start justify-between rounded-xl border p-3 text-left",
                    on ? "border-2 border-primary bg-surface-tint" : "border-border-subtle bg-surface hover:bg-surface-tint")}>
                  <span className="text-body-md">{c.name}</span>
                  <span className="num text-label-lg text-primary">{formatGs(c.priceGs)}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      {products.length > 0 ? (
        <div className="flex flex-col gap-2">
          {mode === "service" ? (
            <button type="button" aria-expanded={showProducts} onClick={() => setShowProducts((s) => !s)}
              className="flex min-h-12 items-center gap-2 self-start text-label-lg text-primary">
              <ChevronDown className={cn("size-4 transition-transform", showProducts && "rotate-180")} />
              {showProducts ? "Ocultar productos" : "Sumar un producto"}
              {lines.some((l) => l.type === "product") ? ` (${lines.filter((l) => l.type === "product").reduce((n, l) => n + l.qty, 0)})` : ""}
            </button>
          ) : null}
          {showProducts ? (
            <ul aria-label="Productos" className="flex flex-col divide-y divide-border-subtle rounded-xl border border-border-subtle">
              {products.map((c) => {
                const qty = productQty(c.id);
                const left = c.stock === null ? null : c.stock - qty;
                return (
                  <li key={c.id} className="flex items-center gap-2 px-3 py-1">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-body-md">{c.name}</span>
                      <span className="text-label-sm text-text-muted">{formatGs(c.priceGs)}{left !== null ? ` · ${left <= 0 ? "sin stock" : `quedan ${left}`}` : ""}</span>
                    </span>
                    <Button type="button" variant="ghost" size="icon-touch" aria-label={`Quitar una ${c.name}`} disabled={qty === 0} onClick={() => changeProduct(c, -1)}><Minus /></Button>
                    <span className="w-6 text-center tabular-nums">{qty}</span>
                    <Button type="button" variant="ghost" size="icon-touch" aria-label={`Sumar una ${c.name}`} disabled={left !== null && left <= 0} onClick={() => changeProduct(c, 1)}><Plus /></Button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ) : null}

      {mode === "service" ? (
        customer ? (
          <PickedCustomer customer={customer} onClear={() => setCustomer(null)} />
        ) : (
          <div className="flex flex-col gap-2">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <Label htmlFor="qs-name" className="text-label-lg">Cliente (opcional)</Label>
                <Input id="qs-name" autoComplete="off" maxLength={40} placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)}
                  className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
              </div>
              {showPhone ? (
                <div className="flex flex-col gap-1">
                  <Label htmlFor="qs-phone" className="text-label-lg">Celular</Label>
                  <Input id="qs-phone" type="tel" inputMode="tel" autoComplete="off" placeholder="0981 000 000" value={phone}
                    onChange={(e) => setPhone(e.target.value)} className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
                </div>
              ) : (
                <button type="button" onClick={() => setShowPhone(true)} className="flex min-h-12 items-center gap-1 self-end text-label-lg text-primary">
                  <Plus className="size-4" /> Celular
                </button>
              )}
            </div>
            {!me ? <CustomerMatches orgId={orgId} name={name} phone={phone} onPick={setCustomer} /> : null}
          </div>
        )
      ) : null}

      <div className="flex items-center justify-between rounded-xl bg-surface-tint px-4 py-2">
        <span className="text-label-lg uppercase">Total</span>
        <span className="num text-display-kpi-mobile text-primary">{formatGs(total)}</span>
      </div>
      <PaymentPicker payment={payment} idPrefix="qs-pay" />

      {cashClosed ? (
        <div role="alert" className="flex flex-col gap-3 rounded-xl bg-danger-bg p-4 text-on-danger-bg">
          {canOpenCash ? (
            <>
              <p className="text-body-md font-medium">La caja está cerrada. Abrila y seguimos con el cobro.</p>
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex min-w-40 flex-1 flex-col gap-1">
                  <Label htmlFor="qs-opening" className="text-label-sm">Efectivo para cambio al abrir</Label>
                  <MoneyInput id="qs-opening" value={opening} onChange={setOpening} />
                </div>
                <Button type="button" size="touch" disabled={opening === null || openingPending} onClick={openCashAndCharge}>Abrir caja y cobrar</Button>
              </div>
            </>
          ) : (
            <p className="text-body-md font-medium">La caja está cerrada. Pedile al encargado que la abra para poder cobrar.</p>
          )}
        </div>
      ) : null}
    </FormDialog>
  );
}
