"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, Check, Info, Loader2, Plus, Store, X } from "lucide-react";
import { toast } from "sonner";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import {
  checkSlug, createBusiness, resendSignupCode, restartSignup, saveStarterTeam, signUp, verifySignupCode,
} from "../onboarding-actions";
import type { FormState } from "../auth-actions";
import { StepActions, StepShell } from "./auth-shell";
import { Field, FormMessage, PasswordField, SubmitButton } from "./form-bits";

/* ───────────────────────── Paso 1: cuenta ───────────────────────── */

export function SignUpForm() {
  const [state, action] = useActionState<FormState, FormData>(signUp, {});
  // Controlada: si hay un error en otro campo, no hay que volver a escribir la contraseña.
  const [password, setPassword] = useState("");
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <Field id="name" name="name" label="Tu nombre" autoComplete="name" placeholder="Ej. Gustavo Benítez"
        defaultValue={state.fields?.name} error={e.name} required />
      <Field id="email" name="email" label="Correo electrónico" type="email" autoComplete="email" inputMode="email"
        placeholder="nombre@gmail.com" defaultValue={state.fields?.email} error={e.email} required />
      <PasswordField id="password" name="password" label="Contraseña" autoComplete="new-password" required
        hint="Mínimo 8 caracteres." error={e.password} value={password} onChange={(ev) => setPassword(ev.target.value)} />
      <FormMessage error={state.error} />
      <SubmitButton>Crear cuenta</SubmitButton>
      <p className="flex gap-2 rounded-xl bg-surface-tint px-4 py-3 text-label-lg text-text-muted">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>¿Te invitaron a una barbería que ya usa Glød? No crees otra cuenta: abrí el enlace del correo de invitación.</span>
      </p>
      <p className="text-center text-label-lg text-text-muted">
        ¿Ya tenés cuenta? <Link href="/ingresar" className="inline-flex h-12 items-center px-1 text-primary">Ingresar</Link>
      </p>
    </form>
  );
}

const RESEND_WAIT = 60;

/** Paso 1 bis: el código de confirmación que llega por correo, en la misma pantalla. */
export function ConfirmCodeForm({ email }: { email: string }) {
  const [state, action] = useActionState<FormState, FormData>(verifySignupCode, {});
  const [code, setCode] = useState(state.fields?.code ?? "");
  const [wait, setWait] = useState(RESEND_WAIT);
  const [sending, startSending] = useTransition();
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  const resend = () => startSending(async () => {
    const r = await resendSignupCode();
    if (r.ok) { toast.success(`Te mandamos otro código a ${email}`); setWait(RESEND_WAIT); } else toast.error(r.error);
  });
  const error = state.fieldErrors?.code;

  return (
    <div className="flex flex-col gap-5">
      <form action={action} className="flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-2">
          <Label htmlFor="code" className="text-label-lg">Código</Label>
          <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={8}
            value={code} onChange={(ev) => setCode(ev.target.value.replace(/\D/g, "").slice(0, 8))}
            aria-invalid={error ? true : undefined} aria-describedby={error ? "code-error" : "code-hint"}
            className={cn("h-16 rounded-xl bg-surface-tint text-center font-display text-headline-lg tracking-[0.4em] tabular-nums", error && "border-danger")} />
          {error
            ? <p id="code-error" className="text-label-sm text-danger">{error}</p>
            : <p id="code-hint" className="text-label-sm text-text-muted">Son números. Si no está en la bandeja de entrada, mirá en Spam o Promociones.</p>}
        </div>
        <SubmitButton>Confirmar y seguir</SubmitButton>
      </form>
      <div className="flex flex-col gap-1 border-t border-border-subtle pt-4 text-label-lg">
        <div className="flex items-center justify-between gap-2">
          <span className="text-text-muted">¿No te llegó?</span>
          <Button type="button" variant="ghost" size="touch" className="-mr-3 text-primary" disabled={wait > 0 || sending} onClick={resend}>
            {sending ? <Loader2 className="animate-spin" /> : null}
            {wait > 0 ? `Pedir otro en ${wait} s` : "Mandar otro código"}
          </Button>
        </div>
        <form action={restartSignup} className="flex items-center justify-between gap-2">
          <span className="text-text-muted">¿Correo equivocado?</span>
          <Button type="submit" variant="ghost" size="touch" className="-mr-3 text-primary">Cambiar correo</Button>
        </form>
      </div>
    </div>
  );
}

/* ───────────────────────── Paso 2: tu barbería ───────────────────────── */

export const toSlug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);

type SlugStatus = "idle" | "checking" | "free" | "taken";

/** Paso 2: nombre, enlace para los clientes (se arma solo), cuántos locales y WhatsApp opcional. */
export function BusinessStep({ siteHost }: { siteHost: string }) {
  const [state, action] = useActionState<FormState, FormData>(createBusiness, {});
  const [name, setName] = useState(state.fields?.name ?? "");
  const [customSlug, setCustomSlug] = useState<string | null>(state.fields?.slug && state.fields.slug !== toSlug(state.fields.name ?? "") ? state.fields.slug : null);
  const [editingSlug, setEditingSlug] = useState(customSlug !== null);
  const [locales, setLocales] = useState<"uno" | "varios">(state.fields?.locales === "varios" ? "varios" : "uno");
  const [branch, setBranch] = useState(state.fields?.branch ?? "");
  // Resultado de la última consulta; el estado se deriva para no quedar desfasado del texto.
  const [checked, setChecked] = useState<{ slug: string; free: boolean } | null>(null);
  const slug = customSlug ?? toSlug(name);
  const status: SlugStatus = slug.length < 3 ? "idle" : checked?.slug === slug ? (checked.free ? "free" : "taken") : "checking";
  const e = state.fieldErrors ?? {};

  // Ver si el enlace está libre mientras escribe (con una pausa para no consultar en cada letra).
  useEffect(() => {
    if (slug.length < 3) return;
    let alive = true;
    const t = setTimeout(async () => {
      const free = await checkSlug(slug);
      if (alive) setChecked({ slug, free });
    }, 450);
    return () => { alive = false; clearTimeout(t); };
  }, [slug]);

  const slugError = e.slug ?? (status === "taken" ? "Ese enlace ya lo usa otra barbería. Probá con otro." : undefined);

  return (
    <StepShell step={2} title="Tu barbería" description="Con esto armamos tu fila y el enlace donde tus clientes sacan número."
      aside={<ClientPreview name={name} branch={locales === "varios" ? branch : ""} link={`${siteHost}/b/${slug || "tu-barberia"}`} />}>
      <form action={action} className="flex flex-col gap-6" noValidate>
        <input type="hidden" name="locales" value={locales} />
        <div className="flex flex-col gap-3">
          <Field id="biz-name" name="name" label="Nombre de tu barbería" placeholder="Ej. Gus Peluquería" autoComplete="organization" autoFocus
            value={name} onChange={(ev) => setName(ev.target.value)} error={e.name} required />
          <div className="flex flex-col gap-2 rounded-xl bg-surface-tint px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-x-2 text-label-sm text-text-muted">Tus clientes sacan número en <SlugBadge status={status} /></span>
                {/* Corta después de "/b/" y, si igual no entra, donde haga falta */}
                <span className="text-body-md [overflow-wrap:anywhere]">{siteHost}/b/<wbr /><strong>{slug || "tu-barberia"}</strong></span>
              </span>
              {!editingSlug ? (
                <Button type="button" variant="ghost" size="touch" className="-mr-3 shrink-0 text-primary" onClick={() => { setEditingSlug(true); setCustomSlug(slug); }}>
                  Cambiar
                </Button>
              ) : null}
            </div>
            {editingSlug ? (
              <Field id="biz-slug" name="slug" label="Enlace" value={slug} maxLength={48} autoCapitalize="none" spellCheck={false}
                onChange={(ev) => setCustomSlug(toSlug(ev.target.value))} error={slugError} hint="Solo letras, números y guiones." required />
            ) : (
              <>
                <input type="hidden" name="slug" value={slug} />
                {slugError ? <p className="text-label-sm text-danger">{slugError}</p> : null}
              </>
            )}
          </div>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-label-lg">¿Cuántos locales tenés?</legend>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="¿Cuántos locales tenés?">
            {([
              { v: "uno", icon: Store, title: "Uno solo", help: "Lo más común" },
              { v: "varios", icon: Building2, title: "Más de uno", help: "Cada local con su fila y su caja" },
            ] as const).map((o) => (
              <button key={o.v} type="button" role="radio" aria-checked={locales === o.v} onClick={() => setLocales(o.v)}
                className={cn("flex min-h-20 flex-col items-start gap-1 rounded-xl border-2 px-3 py-3 text-left transition-colors sm:px-4",
                  locales === o.v ? "border-primary bg-info-bg/40" : "border-border-subtle hover:bg-surface-tint")}>
                <span className="flex items-center gap-2 text-body-md font-semibold"><o.icon aria-hidden className="size-4" strokeWidth={1.75} /> {o.title}</span>
                <span className="text-label-sm text-text-muted">{o.help}</span>
              </button>
            ))}
          </div>
          {locales === "varios" ? (
            <div className="mt-2">
              <Field id="biz-branch" name="branch" label="¿Cómo se llama este local?" placeholder="Ej. Casa Central" value={branch}
                onChange={(ev) => setBranch(ev.target.value)} error={e.branch} hint="Los otros los agregás después, en Configuración." required />
            </div>
          ) : null}
        </fieldset>

        <Field id="biz-phone" name="phone" label="Tu WhatsApp (opcional)" type="tel" inputMode="tel" autoComplete="tel" placeholder="0981 123 456"
          defaultValue={state.fields?.phone} error={e.phone} hint="Solo para ayudarte durante la prueba. No lo compartimos." />
        <FormMessage error={state.error} />
        <SubmitButton>Crear mi barbería</SubmitButton>
      </form>
    </StepShell>
  );
}

function SlugBadge({ status }: { status: SlugStatus }) {
  if (status === "checking") return <span className="inline-flex items-center gap-1 text-label-sm text-text-muted"><Loader2 className="size-3 animate-spin" /> Revisando…</span>;
  if (status === "free") return <span className="inline-flex items-center gap-1 text-label-sm text-success"><Check className="size-3.5" /> Disponible</span>;
  if (status === "taken") return <span className="inline-flex items-center gap-1 text-label-sm text-danger"><X className="size-3.5" /> En uso</span>;
  return null;
}

/** "Así te ven tus clientes": la página que abren al escanear el QR, con el nombre que se va escribiendo. */
function ClientPreview({ name, branch, link }: { name: string; branch: string; link: string }) {
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="text-label-lg text-on-blue-muted">Así te ven tus clientes al escanear el QR</figcaption>
      <div aria-hidden className="mx-auto w-64 rounded-[28px] border-4 border-app-border bg-surface p-4 text-text-main shadow-lg">
        <p className="truncate text-label-sm text-text-muted">{link}</p>
        <p className="mt-3 truncate font-display text-headline-md uppercase">{name.trim() || "Tu barbería"}</p>
        {branch.trim() ? <p className="truncate text-label-sm text-text-muted">{branch}</p> : null}
        <div className="mt-3 rounded-xl bg-surface-tint p-3">
          <p className="text-label-sm text-text-muted">Ahora esperando</p>
          <p className="font-display text-headline-lg">3 personas</p>
          <p className="text-label-sm text-text-muted">Unos 25 minutos</p>
        </div>
        <div className="mt-3 flex h-11 items-center justify-center rounded-xl bg-primary text-label-lg text-primary-foreground">Sacar mi número</div>
      </div>
    </figure>
  );
}

/* ───────────────────────── Paso 3: tu equipo ───────────────────────── */

const PRESETS = [
  { name: "Corte", priceGs: 50_000, durationMin: 30 },
  { name: "Barba", priceGs: 30_000, durationMin: 20 },
  { name: "Corte + barba", priceGs: 70_000, durationMin: 45 },
];
type ServiceDraft = { name: string; priceGs: number | null; durationMin: number; on: boolean };

/** Paso 3: quién corta (el dueño ya sugerido) y qué servicios cobran. Lleva al paso 4. */
export function StarterTeamForm({ maxStaff, ownerName }: { maxStaff: number | null; ownerName: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [meCuts, setMeCuts] = useState(true);
  const [myName, setMyName] = useState(ownerName);
  const [others, setOthers] = useState<string[]>([]);
  const [services, setServices] = useState<ServiceDraft[]>(PRESETS.map((p) => ({ ...p, on: true })));
  const max = Math.min(10, maxStaff ?? 10);
  const barbers = [...(meCuts ? [myName] : []), ...others].map((b) => b.trim()).filter(Boolean);
  const count = (meCuts ? 1 : 0) + others.length;
  const chosen = services.filter((s) => s.on && s.name.trim());
  const othersRef = useRef<HTMLDivElement>(null);

  const addOther = () => {
    setOthers((o) => [...o, ""]);
    setTimeout(() => [...(othersRef.current?.querySelectorAll<HTMLInputElement>("input") ?? [])].at(-1)?.focus(), 0);
  };
  const setService = (i: number, patch: Partial<ServiceDraft>) => setServices((ss) => ss.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  function save() {
    start(async () => {
      const res = await saveStarterTeam({
        barbers,
        services: chosen.map(({ name, priceGs, durationMin }) => ({ name: name.trim(), priceGs: priceGs ?? 0, durationMin })),
      });
      if (!res.ok) { toast.error(res.error ?? "No pudimos guardar."); return; }
      router.push("/empezar/listo");
    });
  }

  return (
    <form className="flex flex-col gap-6" onSubmit={(ev) => { ev.preventDefault(); if (barbers.length && !pending) save(); }}>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section className="flex flex-col gap-3" aria-labelledby="barberos-title">
          <div>
            <h2 id="barberos-title" className="text-headline-sm">¿Quién corta?</h2>
            <p className="text-label-lg text-text-muted">Cada barbero tiene su fila. {maxStaff !== null ? `Tu plan permite hasta ${maxStaff}.` : ""}</p>
          </div>
          <label className="flex min-h-12 items-center gap-3 rounded-xl bg-surface-tint px-4">
            <input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={meCuts} onChange={(ev) => setMeCuts(ev.target.checked)} />
            <span className="text-body-md">Yo también corto</span>
          </label>
          {meCuts ? (
            <Input aria-label="Tu nombre como barbero" value={myName} maxLength={40} onChange={(ev) => setMyName(ev.target.value)}
              placeholder="Tu nombre" className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
          ) : null}
          <div ref={othersRef} className="flex flex-col gap-2">
            {others.map((b, i) => (
              <div key={i} className="flex items-center gap-1">
                <Input aria-label={`Nombre del barbero ${i + (meCuts ? 2 : 1)}`} value={b} maxLength={40} placeholder="Nombre del barbero"
                  onChange={(ev) => setOthers((os) => os.map((x, j) => (j === i ? ev.target.value : x)))}
                  className="h-12 flex-1 rounded-xl bg-surface-tint px-4 text-body-md" />
                <Button type="button" variant="ghost" size="icon-touch" aria-label={`Quitar barbero ${i + (meCuts ? 2 : 1)}`}
                  onClick={() => setOthers((os) => os.filter((_, j) => j !== i))}><X /></Button>
              </div>
            ))}
          </div>
          {count < max ? (
            <Button type="button" variant="secondary" size="touch" className="self-start" onClick={addOther}><Plus /> Agregar barbero</Button>
          ) : null}
          <p className="text-label-sm text-text-muted">A cada uno lo invitás después para que vea su fila en el celular.</p>
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="servicios-title">
          <div>
            <h2 id="servicios-title" className="text-headline-sm">¿Qué cobrás?</h2>
            <p className="text-label-lg text-text-muted">Destildá lo que no hacés y ajustá los precios.</p>
          </div>
          <ul className="flex flex-col gap-2">
            {services.map((s, i) => (
              <li key={i} className={cn("grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 rounded-xl border border-border-subtle p-3 sm:grid-cols-[auto_minmax(0,1fr)_8.5rem]",
                !s.on && "opacity-60")}>
                <input type="checkbox" checked={s.on} aria-label={`Incluir ${s.name || `servicio ${i + 1}`}`} className="size-5 accent-[var(--color-primary)]"
                  onChange={(ev) => setService(i, { on: ev.target.checked })} />
                <Input aria-label={`Nombre del servicio ${i + 1}`} value={s.name} maxLength={60} placeholder="Nombre del servicio"
                  onChange={(ev) => setService(i, { name: ev.target.value })} className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
                <div className="col-start-2 sm:col-start-auto">
                  <MoneyInput id={`svc-price-${i}`} ariaLabel={`Precio de ${s.name || `servicio ${i + 1}`}`} value={s.priceGs}
                    onChange={(v) => setService(i, { priceGs: v })} />
                </div>
              </li>
            ))}
          </ul>
          {services.length < 10 ? (
            <Button type="button" variant="secondary" size="touch" className="self-start"
              onClick={() => setServices((ss) => [...ss, { name: "", priceGs: null, durationMin: 30, on: true }])}>
              <Plus /> Agregar servicio
            </Button>
          ) : null}
        </section>
      </div>

      <StepActions className="flex flex-col gap-2 sm:border-t sm:border-border-subtle sm:pt-5">
        <p role="status" className="text-label-lg text-text-muted">
          {barbers.length === 0
            ? "Sumá al menos un barbero para poder dar números."
            : `${barbers.length} ${barbers.length === 1 ? "barbero" : "barberos"} · ${chosen.length} ${chosen.length === 1 ? "servicio" : "servicios"}${chosen.length ? ` desde ${formatGs(Math.min(...chosen.map((s) => s.priceGs ?? 0)))}` : ""}`}
        </p>
        <Button type="submit" size="touch-lg" className="w-full sm:w-auto sm:self-end sm:px-10" disabled={pending || barbers.length === 0}>
          {pending ? <Loader2 className="animate-spin" /> : null} Guardar y seguir
        </Button>
      </StepActions>
    </form>
  );
}
