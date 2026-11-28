"use client";

import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { adjustStock, saveProduct } from "../actions";
import { productSchema, type ProductInput } from "../schema";
import type { ProductRow } from "../types";
import { LockBadge } from "@/components/states/locked";
import { FormField, MoneyInput, inputClass } from "./ui-bits";

export function ProductEditor({ product, branchName, showCommission, stockEnabled, isOwner, canWrite, onSaved }: {
  product: ProductRow | null;
  branchName: string;
  showCommission: boolean;
  stockEnabled: boolean;
  isOwner: boolean;
  canWrite: boolean;
  onSaved: () => void;
}) {
  const [pending, start] = useTransition();
  const form = useForm<ProductInput>({
    resolver: zodResolver(productSchema),
    defaultValues: product
      ? { id: product.id, name: product.name, priceGs: product.priceGs, costGs: product.costGs,
          commissionPct: product.commissionPct, trackStock: product.trackStock, minStock: product.minStock, active: product.active }
      : { name: "", priceGs: undefined as unknown as number, costGs: 0, commissionPct: null, trackStock: true, minStock: 0, active: true },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    start(async () => {
      const res = await saveProduct(values);
      if (res.ok) {
        toast.success(product ? "Producto actualizado" : "Producto creado");
        onSaved();
      } else toast.error(res.error);
    }),
  );

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
        <FormField id="product-name" label="Nombre" error={errors.name?.message}>
          <Input id="product-name" className={inputClass} placeholder="Ej. Pomada mate" {...form.register("name")} />
        </FormField>
        <div className="grid grid-cols-2 gap-4">
          <FormField id="product-price" label="Precio de venta" error={errors.priceGs?.message}>
            <Controller control={form.control} name="priceGs" render={({ field }) => (
              <MoneyInput id="product-price" value={field.value ?? null} onChange={(v) => field.onChange(v ?? undefined)} invalid={!!errors.priceGs} />
            )} />
          </FormField>
          <FormField id="product-cost" label="Costo" error={errors.costGs?.message}>
            <Controller control={form.control} name="costGs" render={({ field }) => (
              <MoneyInput id="product-cost" value={field.value ?? null} onChange={(v) => field.onChange(v ?? 0)} invalid={!!errors.costGs} />
            )} />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <FormField id="product-min" label="Stock mínimo" hint="Avisa cuando queda poco." error={errors.minStock?.message}>
            <Input id="product-min" type="number" inputMode="numeric" min={0} className={inputClass}
              {...form.register("minStock", { valueAsNumber: true })} />
          </FormField>
          {showCommission ? (
            <FormField id="product-commission" label="Comisión (%)" error={errors.commissionPct?.message}>
              <Input id="product-commission" type="number" inputMode="decimal" min={0} max={100} className={inputClass}
                {...form.register("commissionPct", { setValueAs: (v) => (v === "" || v === null ? null : Number(v)) })} />
            </FormField>
          ) : null}
        </div>
        <Controller control={form.control} name="trackStock" render={({ field }) => (
          <label className="flex items-center justify-between rounded-xl bg-surface-tint px-4 py-3 text-body-md">
            Controlar stock
            <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Controlar stock" />
          </label>
        )} />
        <Controller control={form.control} name="active" render={({ field }) => (
          <label className="flex items-center justify-between rounded-xl bg-surface-tint px-4 py-3 text-body-md">
            Disponible para vender
            <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Disponible para vender" />
          </label>
        )} />
        <Button type="submit" size="touch-lg" disabled={pending || !canWrite}>
          {product ? "Guardar cambios" : "Crear producto"}
        </Button>
      </form>

      {product && stockEnabled && product.trackStock ? <StockBox product={product} branchName={branchName} canWrite={canWrite} /> : null}
      {product && !stockEnabled ? (
        <p className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-tint px-4 py-3 text-label-lg text-text-muted">
          Control de stock y alertas <LockBadge />{isOwner ? <a href="/panel/plan" className="text-primary underline">Ver planes</a> : null}
        </p>
      ) : null}
    </div>
  );
}

function StockBox({ product, branchName, canWrite }: { product: ProductRow; branchName: string; canWrite: boolean }) {
  const [pending, start] = useTransition();
  const [mode, setMode] = useState<"purchase" | "adjust">("purchase");
  const [qty, setQty] = useState("");
  const low = product.qty <= product.minStock;

  const submit = () =>
    start(async () => {
      const n = Number(qty);
      const res = await adjustStock({ productId: product.id, kind: mode, qty: n });
      if (res.ok) {
        toast.success(res.message ?? "Stock actualizado");
        setQty("");
      } else toast.error(res.error);
    });

  return (
    <section aria-label="Stock" className="flex flex-col gap-4 rounded-2xl border border-border-subtle p-4">
      <div className="flex items-baseline justify-between">
        <h3 className="text-headline-sm">Stock en {branchName}</h3>
        <span className={`num text-display-kpi-mobile ${low ? "text-danger" : "text-text-main"}`}>{product.qty}</span>
      </div>
      {low ? <p className="rounded-lg bg-danger-bg px-3 py-2 text-label-lg text-on-danger-bg">Queda poco: el mínimo es {product.minStock}.</p> : null}
      <div role="radiogroup" aria-label="Tipo de movimiento" className="grid grid-cols-2 gap-2">
        {([["purchase", "Ingresar mercadería"], ["adjust", "Corregir stock"]] as const).map(([value, label]) => (
          <button key={value} type="button" role="radio" aria-checked={mode === value} onClick={() => setMode(value)}
            className={`h-12 rounded-xl border text-label-lg ${mode === value ? "border-primary bg-info-bg text-on-info-bg" : "border-border-subtle"}`}>
            {label}
          </button>
        ))}
      </div>
      <FormField id="stock-qty" label={mode === "purchase" ? "Cantidad que entra" : "Cantidad contada en el local"}>
        <Input id="stock-qty" type="number" inputMode="numeric" min={0} className={inputClass} value={qty}
          onChange={(e) => setQty(e.target.value)} />
      </FormField>
      <Button type="button" size="touch" variant="secondary" disabled={pending || !canWrite || qty === ""} onClick={submit}>
        {mode === "purchase" ? "Sumar al stock" : "Guardar conteo"}
      </Button>
    </section>
  );
}
