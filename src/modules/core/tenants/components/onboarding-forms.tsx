"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { MoneyInput } from "@/components/money-input";
import { DrawCheck, GLOD_EASE, GLOD_SPRING } from "@/components/motion/primitives";
import { Button } from "@/components/ui/button";
import { BarberPoleSpinner } from "@/components/ui/glod-loader";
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

function PasswordReadiness({ password }: { password: string }) {
  const len = password.length;
  const ready = len >= 8;
  const strong = len >= 10 && /[A-Za-z]/.test(password) && /\d/.test(password);
  const level = len === 0 ? 0 : strong ? 3 : ready ? 2 : 1;

  return (
    <div className="flex flex-col gap-1.5">
      <AnimatePresence initial={false}>
        {len > 0 ? (
          <motion.div
            key="meter"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: GLOD_EASE }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-3 gap-1.5 pt-0.5 pb-0.5" aria-hidden="true">
              {[1, 2, 3].map((segment) => (
                <span
                  key={segment}
                  className={cn(
                    "h-[3px] rounded-full transition-colors duration-200",
                    level >= segment
                      ? level === 3
                        ? "bg-success"
                        : level === 2
                          ? "bg-primary"
                          : "bg-amber-500"
                      : "bg-border-subtle",
                  )}
                />
              ))}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
      <span className={cn("inline-flex items-center gap-1.5 transition-colors", ready ? "font-medium text-success" : "text-text-muted")}>
        {ready ? <DrawCheck className="size-3.5" strokeWidth={2.5} /> : null}
        {strong ? "Clave segura." : ready ? "Mínimo 8 caracteres cumplido." : "Mínimo 8 caracteres."}
      </span>
    </div>
  );
}

export function SignUpForm() {
  const [state, action] = useActionState<FormState, FormData>(signUp, {});
  // Controlada: si hay un error en otro campo, no hay que volver a escribir la contraseña.
  const [password, setPassword] = useState("");
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field
        id="name"
        name="name"
        label="Tu nombre"
        autoComplete="name"
        placeholder="Ej. Gustavo Benítez"
        defaultValue={state.fields?.name}
        error={e.name}
        required
      />
      <Field
        id="email"
        name="email"
        label="Correo electrónico"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="nombre@gmail.com"
        defaultValue={state.fields?.email}
        error={e.email}
        required
      />
      <PasswordField
        id="password"
        name="password"
        label="Contraseña"
        autoComplete="new-password"
        required
        hint={<PasswordReadiness password={password} />}
        error={e.password}
        value={password}
        onChange={(ev) => setPassword(ev.target.value)}
      />
      <FormMessage error={state.error} />
      <SubmitButton>Crear cuenta</SubmitButton>
      <div className="flex flex-col gap-1 border-t border-border-subtle pt-3 text-center">
        <p className="text-label-lg text-text-muted">
          ¿Ya tenés cuenta? <Link href="/ingresar" className="-my-3.5 inline-flex h-12 items-center px-1 font-semibold text-primary hover:underline underline-offset-4">Ingresar</Link>
        </p>
        <p className="text-label-sm leading-relaxed text-text-muted">
          ¿Te invitaron a una barbería que ya usa Glød? No crees otra cuenta: abrí el enlace del correo.
        </p>
      </div>
    </form>
  );
}

const RESEND_WAIT = 60;

/** Paso 1 bis: celdas OTP con marco de foco deslizante (layoutId) sobre un input nativo accesible. */
export function ConfirmCodeForm({ email }: { email: string }) {
  const [state, action] = useActionState<FormState, FormData>(verifySignupCode, {});
  const [code, setCode] = useState(state.fields?.code ?? "");
  const [focused, setFocused] = useState(false);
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
  const slots = code.length > 6 ? 8 : 6;
  const activeSlot = Math.min(code.length, slots - 1);

  return (
    <div className="flex flex-col gap-5">
      <form action={action} className="flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-2">
          <Label htmlFor="code" className="text-label-lg font-medium">Código</Label>
          <div className="relative">
            <div
              aria-hidden="true"
              className={cn("grid gap-2", slots === 8 ? "grid-cols-8" : "grid-cols-6")}
            >
              {Array.from({ length: slots }).map((_, idx) => {
                const digit = code[idx] ?? "";
                const isCurrent = focused && idx === activeSlot;
                return (
                  <div
                    key={idx}
                    className={cn(
                      "relative flex h-14 items-center justify-center rounded-xl border bg-white font-display text-headline-lg tabular-nums transition-colors duration-150",
                      error
                        ? "border-danger text-danger"
                        : digit
                          ? "border-[#b4c3e0] text-text-main"
                          : "border-border-subtle text-text-muted",
                    )}
                  >
                    {isCurrent ? (
                      <motion.span
                        layoutId="otp-active-frame"
                        transition={GLOD_SPRING}
                        className={cn(
                          "pointer-events-none absolute -inset-px rounded-xl border-2 ring-[3px]",
                          error ? "border-danger ring-danger/15" : "border-primary ring-primary/14",
                        )}
                      />
                    ) : null}
                    {digit ? (
                      <motion.span
                        key={`${idx}-${digit}`}
                        initial={{ y: 5, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: 0.16, ease: GLOD_EASE }}
                      >
                        {digit}
                      </motion.span>
                    ) : isCurrent ? (
                      <span className="h-5 w-[1.5px] animate-pulse rounded-full bg-primary" />
                    ) : null}
                  </div>
                );
              })}
            </div>
            <Input
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={8}
              value={code}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onChange={(ev) => setCode(ev.target.value.replace(/\D/g, "").slice(0, 8))}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "code-error" : "code-hint"}
              className="absolute inset-0 h-full w-full cursor-text opacity-0"
            />
          </div>
          {error
            ? <p id="code-error" className="text-label-sm font-medium text-danger">{error}</p>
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
          <Field
            id="biz-name"
            name="name"
            label="Nombre de tu barbería"
            placeholder="Ej. Gus Peluquería"
            autoComplete="organization"
            autoFocus
            value={name}
            onChange={(ev) => setName(ev.target.value)}
            error={e.name}
            required
          />
          <div className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-[#f5f7fb] px-4 py-3">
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
            <AnimatePresence initial={false}>
              {editingSlug ? (
                <motion.div
                  key="slug-editor"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: GLOD_EASE }}
                  className="overflow-hidden pt-1"
                >
                  <Field
                    id="biz-slug"
                    name="slug"
                    label="Enlace"
                    value={slug}
                    maxLength={48}
                    autoCapitalize="none"
                    spellCheck={false}
                    onChange={(ev) => setCustomSlug(toSlug(ev.target.value))}
                    error={slugError}
                    hint="Solo letras, números y guiones."
                    required
                  />
                </motion.div>
              ) : (
                <>
                  <input type="hidden" name="slug" value={slug} />
                  {slugError ? <p className="text-label-sm font-medium text-danger">{slugError}</p> : null}
                </>
              )}
            </AnimatePresence>
          </div>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-label-lg font-medium text-text-main">¿Cuántos locales tenés?</legend>
          <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="¿Cuántos locales tenés?">
            {([
              { v: "uno", title: "Uno solo", help: "Lo más común" },
              { v: "varios", title: "Más de uno", help: "Cada local con su fila y su caja" },
            ] as const).map((o) => {
              const selected = locales === o.v;
              return (
                <button
                  key={o.v}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setLocales(o.v)}
                  className={cn(
                    "relative flex min-h-20 flex-col items-start gap-1 rounded-xl border bg-white px-4 py-3 text-left transition-colors duration-150",
                    selected ? "border-transparent" : "border-border-subtle hover:border-[#b4c3e0]",
                  )}
                >
                  {selected ? (
                    <motion.span
                      layoutId="locales-active-ring"
                      transition={GLOD_SPRING}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-xl border-2 border-primary bg-primary/[0.03]"
                    />
                  ) : null}
                  <span className={cn("relative z-10 text-body-md font-semibold transition-colors", selected ? "text-primary" : "text-text-main")}>
                    {o.title}
                  </span>
                  <span className="relative z-10 text-label-sm text-text-muted">{o.help}</span>
                </button>
              );
            })}
          </div>
          <AnimatePresence initial={false}>
            {locales === "varios" ? (
              <motion.div
                key="branch-field"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: GLOD_EASE }}
                className="overflow-hidden"
              >
                <div className="pt-2">
                  <Field
                    id="biz-branch"
                    name="branch"
                    label="¿Cómo se llama este local?"
                    placeholder="Ej. Casa Central"
                    value={branch}
                    onChange={(ev) => setBranch(ev.target.value)}
                    error={e.branch}
                    hint="Los otros los agregás después, en Configuración."
                    required
                  />
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </fieldset>

        <Field
          id="biz-phone"
          name="phone"
          label="Tu WhatsApp (opcional)"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0981 123 456"
          defaultValue={state.fields?.phone}
          error={e.phone}
          hint="Solo para ayudarte durante la prueba. No lo compartimos."
        />
        <FormMessage error={state.error} />
        <SubmitButton>Crear mi barbería</SubmitButton>
      </form>
    </StepShell>
  );
}

function SlugBadge({ status }: { status: SlugStatus }) {
  if (status === "checking") return <span className="inline-flex items-center gap-1 text-label-sm text-text-muted"><Loader2 className="size-3 animate-spin" /> Revisando…</span>;
  if (status === "free") return (
    <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="inline-flex items-center gap-1 text-label-sm font-medium text-success">
      <DrawCheck className="size-3.5" strokeWidth={2.4} /> Disponible
    </motion.span>
  );
  if (status === "taken") return (
    <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="inline-flex items-center gap-1 text-label-sm font-medium text-danger">
      <X className="size-3.5" /> En uso
    </motion.span>
  );
  return null;
}

/** "Así te ven tus clientes": vista previa sobria y realista del teléfono al escanear el QR. */
function ClientPreview({ name, branch, link }: { name: string; branch: string; link: string }) {
  const displayName = name.trim() || "Tu barbería";
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="text-label-sm text-white/65">Así te ven tus clientes al escanear el QR</figcaption>
      <div
        aria-hidden
        className="mx-auto w-64 rounded-[28px] border border-white/15 bg-[#071128] p-2 shadow-[0_24px_48px_-20px_rgba(0,0,0,0.65)]"
      >
        <div className="mx-auto mb-2 h-1 w-12 rounded-full bg-white/15" />
        <div className="rounded-[20px] bg-surface p-4 text-text-main">
          <p className="truncate rounded-md bg-[#f5f7fb] px-2.5 py-1 text-[11px] text-text-muted">{link}</p>
          <motion.p
            key={displayName}
            initial={{ opacity: 0.55, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: GLOD_EASE }}
            className="mt-3 truncate font-display text-headline-md font-bold uppercase text-text-main"
          >
            {displayName}
          </motion.p>
          {branch.trim() ? <p className="truncate text-label-sm text-text-muted">{branch}</p> : null}
          <div className="mt-3 rounded-xl bg-[#f5f7fb] p-3">
            <p className="text-label-sm text-text-muted">Ahora esperando</p>
            <p className="mt-0.5 font-display text-headline-lg font-bold text-primary">3 personas</p>
            <p className="text-label-sm text-text-muted">Unos 25 minutos</p>
          </div>
          <div className="mt-3 flex h-11 items-center justify-center rounded-xl bg-primary text-label-lg font-semibold text-primary-foreground">
            Sacar mi número
          </div>
        </div>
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
          <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-border-subtle bg-[#f5f7fb] px-4 transition-colors hover:border-[#b4c3e0]">
            <input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={meCuts} onChange={(ev) => setMeCuts(ev.target.checked)} />
            <span className="text-body-md font-medium">Yo también corto</span>
          </label>
          <AnimatePresence initial={false}>
            {meCuts ? (
              <motion.div
                key="my-barber-name"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18, ease: GLOD_EASE }}
                className="overflow-hidden"
              >
                <Input
                  aria-label="Tu nombre como barbero"
                  value={myName}
                  maxLength={40}
                  onChange={(ev) => setMyName(ev.target.value)}
                  placeholder="Tu nombre"
                  className="h-12 rounded-xl border-border-subtle bg-white px-3.5 text-body-md"
                />
              </motion.div>
            ) : null}
          </AnimatePresence>
          <div ref={othersRef} className="flex flex-col gap-2">
            <AnimatePresence initial={false}>
              {others.map((b, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.16, ease: GLOD_EASE }}
                  className="flex items-center gap-1"
                >
                  <Input
                    aria-label={`Nombre del barbero ${i + (meCuts ? 2 : 1)}`}
                    value={b}
                    maxLength={40}
                    placeholder="Nombre del barbero"
                    onChange={(ev) => setOthers((os) => os.map((x, j) => (j === i ? ev.target.value : x)))}
                    className="h-12 flex-1 rounded-xl border-border-subtle bg-white px-3.5 text-body-md"
                  />
                  <Button type="button" variant="ghost" size="icon-touch" aria-label={`Quitar barbero ${i + (meCuts ? 2 : 1)}`}
                    onClick={() => setOthers((os) => os.filter((_, j) => j !== i))}><X /></Button>
                </motion.div>
              ))}
            </AnimatePresence>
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
              <li
                key={i}
                className={cn(
                  "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 rounded-xl border border-border-subtle p-3 transition-all duration-150 sm:grid-cols-[auto_minmax(0,1fr)_8.5rem]",
                  s.on ? "bg-white" : "bg-[#f5f7fb]/60 opacity-55",
                )}
              >
                <input type="checkbox" checked={s.on} aria-label={`Incluir ${s.name || `servicio ${i + 1}`}`} className="size-5 accent-[var(--color-primary)]"
                  onChange={(ev) => setService(i, { on: ev.target.checked })} />
                <Input aria-label={`Nombre del servicio ${i + 1}`} value={s.name} maxLength={60} placeholder="Nombre del servicio"
                  onChange={(ev) => setService(i, { name: ev.target.value })} className="h-12 rounded-xl border-border-subtle bg-white px-3.5 text-body-md" />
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
        <Button type="submit" size="touch-lg" className="w-full gap-2.5 sm:w-auto sm:self-end sm:px-10" disabled={pending || barbers.length === 0}>
          {pending ? <BarberPoleSpinner size="xs" tone="on-primary" /> : null} Guardar y seguir
        </Button>
      </StepActions>
    </form>
  );
}
