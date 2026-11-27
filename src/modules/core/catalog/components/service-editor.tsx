"use client";

import { useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { saveService } from "../actions";
import { serviceSchema, type ServiceInput } from "../schema";
import type { ServiceRow } from "../types";
import { FormField, MoneyInput, inputClass } from "./ui-bits";

export function ServiceEditor({ service, showCommission, canWrite, onSaved }: {
  service: ServiceRow | null;
  showCommission: boolean;
  canWrite: boolean;
  onSaved: () => void;
}) {
  const [pending, start] = useTransition();
  const form = useForm<ServiceInput>({
    resolver: zodResolver(serviceSchema),
    defaultValues: service
      ? { id: service.id, name: service.name, priceGs: service.priceGs, durationMin: service.durationMin,
          commissionPct: service.commissionPct, active: service.active }
      : { name: "", priceGs: undefined as unknown as number, durationMin: 30, commissionPct: null, active: true },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    start(async () => {
      const res = await saveService(values);
      if (res.ok) {
        toast.success(service ? "Servicio actualizado" : "Servicio creado");
        onSaved();
      } else toast.error(res.error);
    }),
  );

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
      <FormField id="service-name" label="Nombre" error={errors.name?.message}>
        <Input id="service-name" className={inputClass} placeholder="Ej. Corte clásico" {...form.register("name")} />
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <FormField id="service-price" label="Precio" error={errors.priceGs?.message}>
          <Controller control={form.control} name="priceGs" render={({ field }) => (
            <MoneyInput id="service-price" value={field.value ?? null} onChange={(v) => field.onChange(v ?? undefined)} invalid={!!errors.priceGs} />
          )} />
        </FormField>
        <FormField id="service-duration" label="Duración (min)" error={errors.durationMin?.message}>
          <Input id="service-duration" type="number" inputMode="numeric" min={5} step={5} className={inputClass}
            {...form.register("durationMin", { valueAsNumber: true })} />
        </FormField>
      </div>
      {showCommission ? (
        <FormField id="service-commission" label="Comisión (%)" hint="Vacío = usa el % de cada barbero." error={errors.commissionPct?.message}>
          <Input id="service-commission" type="number" inputMode="decimal" min={0} max={100} className={inputClass}
            {...form.register("commissionPct", { setValueAs: (v) => (v === "" || v === null ? null : Number(v)) })} />
        </FormField>
      ) : null}
      <Controller control={form.control} name="active" render={({ field }) => (
        <label className="flex items-center justify-between rounded-xl bg-surface-tint px-4 py-3 text-body-md">
          Disponible para cobrar
          <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Disponible para cobrar" />
        </label>
      )} />
      <Button type="submit" size="touch-lg" disabled={pending || !canWrite}>
        {service ? "Guardar cambios" : "Crear servicio"}
      </Button>
    </form>
  );
}
