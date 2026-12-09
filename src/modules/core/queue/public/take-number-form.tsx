"use client";

import { useActionState, useState, useTransition } from "react";
import { ChevronDown, Ticket, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { Field, FormMessage, SubmitButton } from "@/modules/core/tenants/components/form-bits";
import { takeNumber, type TakeNumberState } from "./actions";
import { forgetMe } from "./forget-me";
import type { RememberedCustomer } from "./customer-cookie";

export type PublicBranch = {
  id: string; name: string; address: string | null; qr_enabled: boolean; waiting: number; wait_min: number;
  staff: { id: string; name: string; status: "available" | "busy" | "break" | "off"; photo_url: string | null }[];
};

const STATUS = { available: "Libre ahora", busy: "Atendiendo", break: "En descanso", off: "" } as const;

/** Sacá tu número (3.1). */
export function TakeNumberForm({ slug, branches, initialBranchId, remembered = null }: {
  slug: string; branches: PublicBranch[]; initialBranchId: string;
  /** Lo que el cliente cargó la última vez en este celular. */
  remembered?: RememberedCustomer | null;
}) {
  const [state, action] = useActionState<TakeNumberState, FormData>(takeNumber, {});
  const [branchId, setBranchId] = useState(initialBranchId);
  const [staffId, setStaffId] = useState("");
  const [known, setKnown] = useState(remembered);
  const [, startForget] = useTransition();
  const branch = branches.find((b) => b.id === branchId) ?? branches[0];

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="branchId" value={branch.id} />
      <input type="hidden" name="staffId" value={staffId} />

      {branches.length > 1 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-label-lg">Sucursal</legend>
          <div className="grid gap-2">
            {branches.map((b) => (
              <button key={b.id} type="button" aria-pressed={b.id === branch.id} onClick={() => { setBranchId(b.id); setStaffId(""); }}
                className={cn("flex min-h-14 flex-col items-start justify-center rounded-xl border px-4 text-left",
                  b.id === branch.id ? "border-2 border-primary bg-surface-tint" : "border-border-subtle")}>
                <span className="text-body-md">{b.name}</span>
                <span className="text-label-sm text-text-muted">{b.waiting} en espera</span>
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      {known && !state.error ? (
        <>
          <input type="hidden" name="name" value={known.name} />
          <input type="hidden" name="phone" value={known.phone} />
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-display text-headline-md">Hola, {known.name}</p>
            <button type="button" className="min-h-12 text-label-lg text-primary underline-offset-4 hover:underline"
              onClick={() => { setKnown(null); startForget(() => forgetMe()); }}>
              ¿No sos {known.name}?
            </button>
          </div>
          <TakeNumberFields staff={branch.staff} staffId={staffId} setStaffId={setStaffId} error={state.error} collapsibleStaff hidePersonal />
        </>
      ) : (
        <TakeNumberFields staff={branch.staff} staffId={staffId} setStaffId={setStaffId} collapsibleStaff
          name={state.fields?.name ?? known?.name} phone={state.fields?.phone ?? known?.phone} error={state.error} />
      )}
    </form>
  );
}

export function TakeNumberFields({ staff, staffId = "", setStaffId, name, phone, error, example = false, collapsibleStaff = false, hidePersonal = false }: {
  staff: PublicBranch["staff"];
  example?: boolean;
  /** Barbero plegado: por defecto "el primero libre"; se despliega con un toque. */
  collapsibleStaff?: boolean;
  /** Cliente conocido: no se vuelven a pedir nombre ni celular. */
  hidePersonal?: boolean;
  staffId?: string;
  setStaffId?: (id: string) => void;
  name?: string;
  phone?: string;
  error?: string;
}) {
  const [staffOpen, setStaffOpen] = useState(!collapsibleStaff || staffId !== "");
  const chosen = staff.find((s) => s.id === staffId);
  return (
    <>
      {hidePersonal ? null : (<>
      <Field id="client-name" name="name" label="Tu nombre" readOnly={example} autoComplete={example ? "off" : "given-name"} placeholder="Ej. Carlos" maxLength={40}
        defaultValue={name} required />
      <div className="flex flex-col gap-1">
        <Field id="client-phone" name="phone" label="Celular (opcional)" type="tel" inputMode="tel" readOnly={example} autoComplete={example ? "off" : "tel"}
          placeholder="0981 000 000" defaultValue={phone} />
        <p className="text-label-sm text-text-muted">Solo lo usa la barbería para avisarte y reconocerte en tu próxima visita. No aparece en ninguna pantalla.</p>
      </div>
      </>)}

      {!staffOpen ? (
        <button type="button" aria-expanded={false} onClick={() => setStaffOpen(true)}
          className="flex min-h-14 items-center justify-between rounded-xl border border-border-subtle px-4 text-left">
          <span className="flex flex-col">
            <span className="text-label-sm text-text-muted">Barbero</span>
            <span className="text-body-md">{chosen ? chosen.name : "El primero libre (más rápido)"}</span>
          </span>
          <span className="flex items-center gap-1 text-label-lg text-primary">Elegir <ChevronDown className="size-4" /></span>
        </button>
      ) : (

      <fieldset disabled={example} className="flex flex-col gap-2">
        <legend className="mb-2 text-label-lg">Elegí barbero</legend>
        <button type="button" aria-pressed={staffId === ""} onClick={setStaffId ? () => setStaffId("") : undefined}
          className={cn("flex min-h-16 items-center justify-between rounded-xl px-4 text-left",
            staffId === "" ? "bg-primary text-primary-foreground" : "border border-border-subtle bg-surface-tint")}>
          <span className="flex flex-col"><span className="text-body-lg">Cualquiera (el más rápido)</span>
            <span className="text-label-sm opacity-80">Menor tiempo de espera</span></span>
          <Zap className="size-5" />
        </button>
        {staff.map((s) => (
          <button key={s.id} type="button" aria-pressed={staffId === s.id} onClick={setStaffId ? () => setStaffId(s.id) : undefined} aria-label={s.name}
            className={cn("flex min-h-14 items-center justify-between rounded-xl border px-4 text-left",
              staffId === s.id ? "border-2 border-primary bg-surface-tint" : "border-border-subtle")}>
            <span className="text-body-md">{s.name}</span>
            <span className={cn("rounded-full px-3 py-1 text-label-sm",
              s.status === "available" ? "bg-success-bg text-on-success-bg" : "bg-neutral-bg text-on-neutral-bg")}>{STATUS[s.status]}</span>
          </button>
        ))}
      </fieldset>
      )}

      <FormMessage error={error} />
      <SubmitButton><Ticket strokeWidth={1.75} /> Sacar mi número</SubmitButton>
    </>
  );
}
