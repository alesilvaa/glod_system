"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { checkSlug, createBusiness, saveStarterTeam, signUp } from "../onboarding-actions";
import type { FormState } from "../auth-actions";
import { Field, FormMessage, PasswordField, SubmitButton } from "./form-bits";

export function Steps({ current }: { current: 1 | 2 | 3 }) {
  const steps = ["Tu cuenta", "Tu negocio", "Tu equipo"];
  return (
    <ol aria-label="Pasos" className="mb-6 flex gap-2">
      {steps.map((s, i) => (
        <li key={s} aria-current={i + 1 === current ? "step" : undefined}
          className={`flex-1 border-t-4 pt-2 text-label-sm ${i + 1 <= current ? "border-primary text-primary" : "border-border-subtle text-text-muted"}`}>
          {i + 1}. {s}
        </li>
      ))}
    </ol>
  );
}

export function SignUpForm() {
  const [state, action] = useActionState<FormState, FormData>(signUp, {});
  // Controlada: si hay un error (p. ej. otro campo), no hay que volver a escribir la contraseña.
  const [password, setPassword] = useState("");
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <Steps current={1} />
      <Field id="name" name="name" label="Tu nombre" autoComplete="name" defaultValue={state.fields?.name} required />
      <Field id="email" name="email" label="Correo electrónico" type="email" autoComplete="email" inputMode="email" defaultValue={state.fields?.email} required />
      <PasswordField id="password" name="password" label="Contraseña (mínimo 8)" autoComplete="new-password" required
        value={password} onChange={(e) => setPassword(e.target.value)} />
      <FormMessage error={state.error} ok={state.ok} />
      <SubmitButton>Crear cuenta gratis</SubmitButton>
      <p className="text-center text-label-sm text-text-muted">10 días gratis, sin tarjeta.</p>
      <div className="flex items-center justify-between border-t border-border-subtle pt-5 text-label-lg">
        <span className="text-text-muted">¿Ya tenés cuenta?</span>
        <Link href="/ingresar" className="text-primary">Ingresar</Link>
      </div>
    </form>
  );
}

const toSlug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);

export function BusinessForm() {
  const [state, action] = useActionState<FormState, FormData>(createBusiness, {});
  const [name, setName] = useState(state.fields?.name ?? "");
  const [slug, setSlug] = useState(state.fields?.slug ?? "");
  const [touchedSlug, setTouchedSlug] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
  const effectiveSlug = touchedSlug ? slug : toSlug(name);

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <Steps current={2} />
      <Field id="biz-name" name="name" label="Nombre del negocio" placeholder="Ej. Gus Peluquería" value={name}
        onChange={(e) => { setName(e.target.value); setAvailable(null); }} required />
      <div className="flex flex-col gap-2">
        <Field id="biz-slug" name="slug" label="Dirección para tus clientes" value={effectiveSlug}
          onChange={(e) => { setTouchedSlug(true); setSlug(toSlug(e.target.value)); setAvailable(null); }}
          onBlur={async () => effectiveSlug.length >= 3 && setAvailable(await checkSlug(effectiveSlug))} required />
        <p className="text-label-sm text-text-muted">
          glod.manageopy.com/b/<strong>{effectiveSlug || "tu-barberia"}</strong>
          {available === true ? <span className="text-success"> · disponible</span> : null}
          {available === false ? <span className="text-danger"> · no disponible</span> : null}
        </p>
      </div>
      <Field id="biz-branch" name="branch" label="Nombre de la primera sucursal" defaultValue={state.fields?.branch ?? "Casa Central"} required />
      <div className="flex flex-col gap-1">
        <Field id="biz-phone" name="phone" label="Tu WhatsApp" type="tel" inputMode="tel" autoComplete="tel" placeholder="0981 123 456"
          defaultValue={state.fields?.phone} required />
        <p className="text-label-sm text-text-muted">Para ayudarte durante la prueba. No lo compartimos.</p>
      </div>
      <FormMessage error={state.error} />
      <SubmitButton>Crear mi negocio</SubmitButton>
    </form>
  );
}

const PRESETS = [
  { name: "Corte", priceGs: 50_000, durationMin: 30 },
  { name: "Barba", priceGs: 30_000, durationMin: 20 },
  { name: "Corte + barba", priceGs: 70_000, durationMin: 45 },
];

export function StarterTeamForm({ maxStaff }: { maxStaff: number | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [barbers, setBarbers] = useState(maxStaff === 1 ? [""] : ["", ""]);
  const max = Math.min(10, maxStaff ?? 10);
  const hasBarber = barbers.some((b) => b.trim());
  const [services, setServices] = useState(PRESETS.map((p) => ({ ...p, on: true })));

  function save() {
    start(async () => {
      const res = await saveStarterTeam({
        barbers: barbers.map((b) => b.trim()).filter(Boolean),
        services: services.filter((s) => s.on && s.name.trim()).map(({ name, priceGs, durationMin }) => ({ name: name.trim(), priceGs, durationMin })),
      });
      if (!res.ok) {
        toast.error(res.error ?? "No pudimos guardar.");
        return;
      }
      toast.success("¡Listo! Tu barbería ya está armada.");
      router.push("/mostrador");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Steps current={3} />
      <section className="flex flex-col gap-3" aria-labelledby="barberos-title">
        <div>
          <h2 id="barberos-title" className="text-headline-sm">¿Quiénes cortan?</h2>
          <p className="text-label-sm text-text-muted">Si cortás vos solo, poné tu nombre.{maxStaff !== null ? ` Tu plan permite hasta ${maxStaff}.` : ""}</p>
        </div>
        {barbers.map((b, i) => (
          <Input key={i} aria-label={`Barbero ${i + 1}`} placeholder={`Barbero ${i + 1}`} value={b} maxLength={40}
            onChange={(e) => setBarbers((bs) => bs.map((x, j) => (j === i ? e.target.value : x)))}
            className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
        ))}
        {barbers.length < max ? (
          <Button type="button" variant="ghost" size="touch" className="self-start" onClick={() => setBarbers((bs) => [...bs, ""])}>
            <Plus /> Agregar otro
          </Button>
        ) : null}
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="servicios-title">
        <h2 id="servicios-title" className="text-headline-sm">Servicios y precios</h2>
        {services.map((s, i) => (
          <div key={i} className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 sm:grid-cols-[auto_1fr_10rem]">
            <input type="checkbox" checked={s.on} aria-label={`Incluir ${s.name}`} className="size-6 accent-[var(--color-primary)]"
              onChange={(e) => setServices((ss) => ss.map((x, j) => (j === i ? { ...x, on: e.target.checked } : x)))} />
            <Input aria-label={`Nombre del servicio ${i + 1}`} value={s.name} maxLength={60}
              onChange={(e) => setServices((ss) => ss.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
              className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
            <div className="col-start-2 sm:col-start-auto">
              <MoneyInput id={`svc-price-${i}`} ariaLabel={`Precio de ${s.name}`} value={s.priceGs}
              onChange={(v) => setServices((ss) => ss.map((x, j) => (j === i ? { ...x, priceGs: v ?? 0 } : x)))} />
            </div>
          </div>
        ))}
        <p className="text-label-sm text-text-muted">Después podés cambiar todo desde Catálogo.</p>
      </section>
      <Button size="touch-lg" disabled={pending || !hasBarber} onClick={save}>Guardar y abrir el mostrador</Button>
      {!hasBarber ? <p role="status" className="-mt-3 text-center text-label-sm text-text-muted">Cargá al menos un barbero para poder dar números.</p> : null}
    </div>
  );
}
