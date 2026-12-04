"use client";

import { useRef, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { FormDialog } from "@/components/patterns/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { createClient } from "@/lib/supabase/client";
import { saveProduct, saveService, saveStaff } from "../actions";
import { productSchema, serviceSchema, staffSchema, type ProductInput, type ServiceInput, type StaffInput } from "../schema";
import type { ProductRow, ServiceRow, StaffRow } from "../types";
import { FormField, Initials, inputClass, MoneyInput } from "./ui-bits";

const pctField = { setValueAs: (v: unknown) => (v === "" || v === null ? null : Number(v)) };

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-12 items-center justify-between rounded-xl bg-surface-tint px-4 py-2 text-body-md">
      {label}
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </label>
  );
}

/** Crear o editar un servicio. */
export function ServiceDialog({ service, showCommission, canWrite, onClose }: {
  service: ServiceRow | null;
  showCommission: boolean;
  canWrite: boolean;
  onClose: () => void;
}) {
  const [pending, start] = useTransition();
  const form = useForm<ServiceInput>({
    resolver: zodResolver(serviceSchema),
    defaultValues: service
      ? { id: service.id, name: service.name, priceGs: service.priceGs, durationMin: service.durationMin, commissionPct: service.commissionPct, active: service.active }
      : { name: "", priceGs: undefined as unknown as number, durationMin: 30, commissionPct: null, active: true },
  });
  const { errors, isDirty } = form.formState;
  const submit = form.handleSubmit((values) => start(async () => {
    const res = await saveService(values);
    if (!res.ok) return void toast.error(res.error);
    toast.success(service ? "Servicio actualizado" : "Servicio creado");
    onClose();
  }));

  return (
    <FormDialog open onOpenChange={(o) => !o && onClose()} title={service ? "Editar servicio" : "Nuevo servicio"}
      description={service ? service.name : "Aparece al dar número y al cobrar."}
      submitLabel={service ? "Guardar cambios" : "Crear servicio"} onSubmit={() => void submit()} pending={pending}
      dirty={isDirty} canSubmit={canWrite}>
      <FormField id="service-name" label="Nombre" error={errors.name?.message}>
        <Input id="service-name" autoFocus className={inputClass} placeholder="Corte clásico" {...form.register("name")} />
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <FormField id="service-price" label="Precio" error={errors.priceGs?.message}>
          <Controller control={form.control} name="priceGs" render={({ field }) => (
            <MoneyInput id="service-price" value={field.value ?? null} onChange={(v) => field.onChange(v ?? undefined)} invalid={!!errors.priceGs} />
          )} />
        </FormField>
        <FormField id="service-duration" label="Duración (min)" hint="Sirve para estimar la espera." error={errors.durationMin?.message}>
          <Input id="service-duration" type="number" inputMode="numeric" min={5} step={5} className={inputClass}
            {...form.register("durationMin", { valueAsNumber: true })} />
        </FormField>
      </div>
      {showCommission ? (
        <FormField id="service-commission" label="Comisión (%)" hint="Vacío = usa el % de cada barbero." error={errors.commissionPct?.message}>
          <Input id="service-commission" type="number" inputMode="decimal" min={0} max={100} className={inputClass} {...form.register("commissionPct", pctField)} />
        </FormField>
      ) : null}
      <Controller control={form.control} name="active" render={({ field }) => (
        <ToggleRow label="Disponible para cobrar" checked={field.value} onChange={field.onChange} />
      )} />
    </FormDialog>
  );
}

/** Crear o editar un producto (el stock se mueve aparte: ingresar mercadería o corregir). */
export function ProductDialog({ product, showCommission, stockEnabled, canWrite, onClose }: {
  product: ProductRow | null;
  showCommission: boolean;
  stockEnabled: boolean;
  canWrite: boolean;
  onClose: () => void;
}) {
  const [pending, start] = useTransition();
  const form = useForm<ProductInput>({
    resolver: zodResolver(productSchema),
    defaultValues: product
      ? { id: product.id, name: product.name, priceGs: product.priceGs, costGs: product.costGs, commissionPct: product.commissionPct,
          trackStock: product.trackStock, minStock: product.minStock, active: product.active }
      : { name: "", priceGs: undefined as unknown as number, costGs: 0, commissionPct: null, trackStock: true, minStock: 0, active: true },
  });
  const { errors, isDirty } = form.formState;
  const trackStock = useWatch({ control: form.control, name: "trackStock" });
  const submit = form.handleSubmit((values) => start(async () => {
    const res = await saveProduct(values);
    if (!res.ok) return void toast.error(res.error);
    toast.success(product ? "Producto actualizado" : "Producto creado");
    onClose();
  }));

  return (
    <FormDialog open onOpenChange={(o) => !o && onClose()} title={product ? "Editar producto" : "Nuevo producto"}
      description={product ? product.name : "Lo que vendés en el local: pomadas, aceites…"}
      submitLabel={product ? "Guardar cambios" : "Crear producto"} onSubmit={() => void submit()} pending={pending}
      dirty={isDirty} canSubmit={canWrite}>
      <FormField id="product-name" label="Nombre" error={errors.name?.message}>
        <Input id="product-name" autoFocus className={inputClass} placeholder="Pomada mate" {...form.register("name")} />
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <FormField id="product-price" label="Precio de venta" error={errors.priceGs?.message}>
          <Controller control={form.control} name="priceGs" render={({ field }) => (
            <MoneyInput id="product-price" value={field.value ?? null} onChange={(v) => field.onChange(v ?? undefined)} invalid={!!errors.priceGs} />
          )} />
        </FormField>
        <FormField id="product-cost" label="Costo" hint="Para calcular el margen." error={errors.costGs?.message}>
          <Controller control={form.control} name="costGs" render={({ field }) => (
            <MoneyInput id="product-cost" value={field.value ?? null} onChange={(v) => field.onChange(v ?? 0)} invalid={!!errors.costGs} />
          )} />
        </FormField>
      </div>
      {showCommission ? (
        <FormField id="product-commission" label="Comisión (%)" hint="Vacío = usa el % de cada barbero." error={errors.commissionPct?.message}>
          <Input id="product-commission" type="number" inputMode="decimal" min={0} max={100} className={inputClass} {...form.register("commissionPct", pctField)} />
        </FormField>
      ) : null}
      {stockEnabled ? (
        <>
          <Controller control={form.control} name="trackStock" render={({ field }) => (
            <ToggleRow label="Controlar stock" checked={field.value} onChange={field.onChange} />
          )} />
          {trackStock ? (
            <FormField id="product-min" label="Stock mínimo" hint="Avisa cuando queda esta cantidad o menos." error={errors.minStock?.message}>
              <Input id="product-min" type="number" inputMode="numeric" min={0} className={`${inputClass} w-40`} {...form.register("minStock", { valueAsNumber: true })} />
            </FormField>
          ) : null}
        </>
      ) : null}
      <Controller control={form.control} name="active" render={({ field }) => (
        <ToggleRow label="Disponible para vender" checked={field.value} onChange={field.onChange} />
      )} />
    </FormDialog>
  );
}

const BUCKET = "staff-photos";
const MAX_BYTES = 2 * 1024 * 1024;

/** Crear o editar un barbero, con su foto (la ven los clientes en el QR y la TV). */
export function StaffDialog({ member, orgId, branches, defaultBranchId, showCommission, canWrite, onClose }: {
  member: StaffRow | null;
  orgId: string;
  branches: { id: string; name: string }[];
  defaultBranchId: string;
  showCommission: boolean;
  canWrite: boolean;
  onClose: () => void;
}) {
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(member?.photoUrl ?? null);
  const fileRef = useRef<HTMLInputElement>(null);
  const form = useForm<StaffInput>({
    resolver: zodResolver(staffSchema),
    defaultValues: member
      ? { id: member.id, displayName: member.displayName, chairLabel: member.chairLabel ?? "", branchId: member.branchId,
          commissionPct: member.commissionPct, active: member.active, photoPath: member.photoPath }
      : { displayName: "", chairLabel: "", branchId: defaultBranchId, commissionPct: 0, active: true, photoPath: null },
  });
  const { errors, isDirty } = form.formState;
  const name = useWatch({ control: form.control, name: "displayName" });

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return void toast.error("Usá una foto JPG, PNG o WEBP.");
    if (file.size > MAX_BYTES) return void toast.error("La foto pesa más de 2 MB.");
    setUploading(true);
    const supabase = createClient();
    const ext = file.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${orgId}/${member?.id ?? "nuevo"}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
    setUploading(false);
    if (error) return void toast.error("No pudimos subir la foto. Probá de nuevo.");
    form.setValue("photoPath", path, { shouldDirty: true });
    setPreview(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
  }

  const submit = form.handleSubmit((values) => start(async () => {
    const res = await saveStaff(values);
    if (!res.ok) return void toast.error(res.error);
    toast.success(member ? "Barbero actualizado" : "Barbero agregado");
    onClose();
  }));

  return (
    <FormDialog open onOpenChange={(o) => !o && onClose()} title={member ? "Editar barbero" : "Nuevo barbero"}
      description={member ? member.displayName : "Aparece en la fila, en el QR y en la TV."}
      submitLabel={member ? "Guardar cambios" : "Agregar barbero"} onSubmit={() => void submit()} pending={pending || uploading}
      dirty={isDirty} canSubmit={canWrite}>
      <div className="flex items-center gap-4">
        <Initials name={name || "?"} url={preview} size={64} />
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Elegir foto"
            onChange={(e) => onFile(e.target.files?.[0])} />
          <Button type="button" variant="secondary" size="touch" disabled={uploading || !canWrite} onClick={() => fileRef.current?.click()}>
            <Upload strokeWidth={1.75} /> {uploading ? "Subiendo…" : preview ? "Cambiar foto" : "Subir foto"}
          </Button>
          {preview ? (
            <Button type="button" variant="ghost" size="touch" disabled={uploading || !canWrite}
              onClick={() => { form.setValue("photoPath", null, { shouldDirty: true }); setPreview(null); }}>
              <Trash2 strokeWidth={1.75} /> Quitar foto
            </Button>
          ) : null}
        </div>
      </div>
      <FormField id="staff-name" label="Nombre" error={errors.displayName?.message}>
        <Input id="staff-name" autoFocus className={inputClass} placeholder="Gustavo" {...form.register("displayName")} />
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <FormField id="staff-chair" label="Sillón" error={errors.chairLabel?.message}>
          <Input id="staff-chair" className={inputClass} placeholder="Sillón 1" {...form.register("chairLabel")} />
        </FormField>
        <FormField id="staff-branch" label="Sucursal" error={errors.branchId?.message}>
          <select id="staff-branch" className={`${inputClass} w-full border border-input`} {...form.register("branchId")}>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </FormField>
      </div>
      {showCommission ? (
        <FormField id="staff-commission" label="Comisión (%)" error={errors.commissionPct?.message}>
          <Input id="staff-commission" type="number" inputMode="decimal" min={0} max={100} className={`${inputClass} w-40`}
            {...form.register("commissionPct", { valueAsNumber: true })} />
        </FormField>
      ) : null}
      <Controller control={form.control} name="active" render={({ field }) => (
        <ToggleRow label="Atiende clientes" checked={field.value} onChange={field.onChange} />
      )} />
      {member && !member.hasLogin ? (
        <p className="text-label-sm text-text-muted">Sin usuario propio: lo maneja el mostrador. Para darle acceso, invitalo desde Usuarios.</p>
      ) : null}
    </FormDialog>
  );
}
