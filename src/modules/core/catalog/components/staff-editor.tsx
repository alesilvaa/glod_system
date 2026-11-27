"use client";

import { useRef, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { createClient } from "@/lib/supabase/client";
import { saveStaff } from "../actions";
import { staffSchema, type StaffInput } from "../schema";
import type { StaffRow } from "../types";
import { FormField, Initials, inputClass } from "./ui-bits";

const BUCKET = "staff-photos";
const MAX_BYTES = 2 * 1024 * 1024;

export function StaffEditor({ member, orgId, branches, defaultBranchId, showCommission, canWrite, onSaved }: {
  member: StaffRow | null;
  orgId: string;
  branches: { id: string; name: string }[];
  defaultBranchId: string;
  showCommission: boolean;
  canWrite: boolean;
  onSaved: () => void;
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
  const { errors } = form.formState;
  const name = useWatch({ control: form.control, name: "displayName" });

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return toast.error("Usá una foto JPG, PNG o WEBP.");
    if (file.size > MAX_BYTES) return toast.error("La foto pesa más de 2 MB.");
    setUploading(true);
    const supabase = createClient();
    const ext = file.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${orgId}/${member?.id ?? "nuevo"}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
    setUploading(false);
    if (error) return toast.error("No pudimos subir la foto. Probá de nuevo.");
    form.setValue("photoPath", path, { shouldDirty: true });
    setPreview(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
  }

  const onSubmit = form.handleSubmit((values) =>
    start(async () => {
      const res = await saveStaff(values);
      if (res.ok) {
        toast.success(member ? "Barbero actualizado" : "Barbero agregado");
        onSaved();
      } else toast.error(res.error);
    }),
  );

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
      <div className="flex items-center gap-4">
        <Initials name={name || "?"} url={preview} size={64} />
        <div className="flex flex-col gap-1">
          <span className="text-label-lg">Foto (la ven los clientes)</span>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
            aria-label="Elegir foto" onChange={(e) => onFile(e.target.files?.[0])} />
          <Button type="button" variant="secondary" size="touch" disabled={uploading || !canWrite}
            onClick={() => fileRef.current?.click()}>
            <Upload strokeWidth={1.75} /> {uploading ? "Subiendo…" : preview ? "Cambiar foto" : "Subir foto"}
          </Button>
        </div>
      </div>
      <FormField id="staff-name" label="Nombre" error={errors.displayName?.message}>
        <Input id="staff-name" className={inputClass} placeholder="Ej. Gustavo" {...form.register("displayName")} />
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <FormField id="staff-chair" label="Sillón" error={errors.chairLabel?.message}>
          <Input id="staff-chair" className={inputClass} placeholder="Ej. Sillón 1" {...form.register("chairLabel")} />
        </FormField>
        <FormField id="staff-branch" label="Sucursal" error={errors.branchId?.message}>
          <select id="staff-branch" className={`${inputClass} w-full border border-input`} {...form.register("branchId")}>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </FormField>
      </div>
      {showCommission ? (
        <FormField id="staff-commission" label="Comisión (%)" error={errors.commissionPct?.message}>
          <Input id="staff-commission" type="number" inputMode="decimal" min={0} max={100} className={inputClass}
            {...form.register("commissionPct", { valueAsNumber: true })} />
        </FormField>
      ) : null}
      <Controller control={form.control} name="active" render={({ field }) => (
        <label className="flex items-center justify-between rounded-xl bg-surface-tint px-4 py-3 text-body-md">
          Atiende clientes
          <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Atiende clientes" />
        </label>
      )} />
      {member && !member.hasLogin ? (
        <p className="text-label-sm text-text-muted">Sin usuario propio: lo maneja recepción. Las invitaciones llegan en Usuarios.</p>
      ) : null}
      <Button type="submit" size="touch-lg" disabled={pending || uploading || !canWrite}>
        {member ? "Guardar cambios" : "Agregar barbero"}
      </Button>
    </form>
  );
}
