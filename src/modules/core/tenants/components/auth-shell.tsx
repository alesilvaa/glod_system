import type { ReactNode } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ReceiptText, Ticket, Tv } from "lucide-react";
import { GlodMark } from "@/components/layout/glod-mark";
import { cn } from "@/lib/utils";

const BENEFITS = [
  { icon: Ticket, text: "Turnos por orden de llegada: en el mostrador o con el QR de la puerta." },
  { icon: Tv, text: "Pantalla de espera en vivo para la sala." },
  { icon: ReceiptText, text: "Cobro, caja y lo que hizo cada barbero, al cerrar el día." },
];

function Card({ eyebrow, title, description, children }: { eyebrow?: string; title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-surface p-5 text-text-main shadow-sm sm:p-8">
      {eyebrow ? <p className="text-label-sm uppercase tracking-wider text-primary">{eyebrow}</p> : null}
      <h1 className="font-display text-headline-lg uppercase">{title}</h1>
      {description ? <p className="mt-1 text-body-md text-text-muted">{description}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}

/**
 * Pantalla de acceso (ingresar, recuperar clave, invitación): a la izquierda qué es Glød (solo en
 * pantallas anchas); a la derecha, la tarjeta. En celular arranca arriba para que el teclado no tape.
 */
export function AuthShell({ eyebrow, title, description, children, footer }: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  /** Debajo de la tarjeta (p. ej. ayuda para el equipo invitado). */
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh flex-1 lg:grid-cols-[5fr_7fr]">
      <aside className="hidden flex-col justify-between gap-10 bg-app-bg p-12 lg:flex">
        <GlodMark subtitle="Gestión para barberías · Paraguay" />
        <div className="flex flex-col gap-6">
          <h2 className="font-display text-[48px] leading-[1.05] font-bold uppercase">La sala en orden, la caja al día</h2>
          <ul className="flex flex-col gap-4">
            {BENEFITS.map((b) => (
              <li key={b.text} className="flex items-start gap-3 text-body-lg text-on-blue-muted">
                <b.icon aria-hidden className="mt-0.5 size-5 shrink-0 text-on-app-bg" strokeWidth={1.75} /> {b.text}
              </li>
            ))}
          </ul>
        </div>
        <p className="border-t border-app-border pt-6 text-label-lg">10 días gratis · sin tarjeta · planes desde Gs. 99.000/mes</p>
      </aside>
      <main className="flex flex-col items-center bg-app-bg px-4 pt-6 pb-10 lg:justify-center lg:bg-surface-tint lg:p-12">
        <div className="flex w-full max-w-md flex-col gap-6">
          <div className="lg:hidden"><GlodMark subtitle="Gestión para barberías · Paraguay" /></div>
          <Card eyebrow={eyebrow} title={title} description={description}>{children}</Card>
          {footer ? <div className="text-center text-label-lg text-on-blue-muted lg:text-text-muted">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}

/** Los pasos del registro, en orden. El último presenta cómo se usa Glød. */
export const SIGNUP_STEPS = [
  { title: "Tu cuenta", hint: "Para entrar desde cualquier celular o computadora." },
  { title: "Tu barbería", hint: "El nombre y el enlace donde tus clientes sacan número." },
  { title: "Tu equipo", hint: "Quién corta y cuánto cobrás." },
  { title: "Cómo se usa", hint: "Un día con Glød, en tres momentos." },
] as const;
export type SignupStep = 1 | 2 | 3 | 4;

/**
 * Marco del registro. Escritorio: los cuatro pasos a la izquierda (con su para qué) y, debajo,
 * una vista previa opcional; la tarjeta a la derecha. Celular: "Paso N de 4" con barra de avance.
 */
export function StepShell({ step, title, description, children, aside, wide = false, back }: {
  step: SignupStep;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  /** Vista previa en vivo en el panel izquierdo (solo escritorio). */
  aside?: ReactNode;
  /** Tarjeta más ancha para pasos con dos columnas. */
  wide?: boolean;
  back?: { href: string; label: string };
}) {
  const current = SIGNUP_STEPS[step - 1];
  return (
    <div className="grid min-h-dvh flex-1 lg:grid-cols-[minmax(320px,4fr)_8fr]">
      <aside className="hidden flex-col gap-10 bg-app-bg p-10 lg:flex xl:p-12">
        <GlodMark subtitle="Armá tu barbería · 10 días gratis" />
        <ol aria-label="Pasos del registro" className="flex flex-col gap-2">
          {SIGNUP_STEPS.map((s, i) => {
            const n = i + 1;
            const state = n < step ? "done" : n === step ? "current" : "next";
            return (
              <li key={s.title} aria-current={state === "current" ? "step" : undefined}
                className={cn("flex items-start gap-3 rounded-2xl p-3", state === "current" && "bg-app-bg-elevated")}>
                <span aria-hidden className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-label-lg",
                  state === "done" && "bg-success text-white",
                  state === "current" && "bg-on-app-bg text-app-bg",
                  state === "next" && "border border-app-border text-on-blue-muted")}>
                  {state === "done" ? <Check className="size-4" /> : n}
                </span>
                <span className="flex flex-col">
                  <span className={cn("text-body-lg", state === "next" ? "text-on-blue-muted" : "text-on-app-bg font-semibold")}>
                    {s.title}<span className="sr-only">{state === "done" ? " (hecho)" : state === "current" ? " (paso actual)" : ""}</span>
                  </span>
                  <span className="text-label-lg text-on-blue-muted">{s.hint}</span>
                </span>
              </li>
            );
          })}
        </ol>
        {aside ? <div className="mt-auto">{aside}</div> : <p className="mt-auto border-t border-app-border pt-6 text-label-lg text-on-blue-muted">Sin tarjeta. Si no te sirve, no pagás nada.</p>}
      </aside>

      <main className="flex flex-col items-center bg-app-bg px-4 pt-5 pb-10 lg:justify-center lg:bg-surface-tint lg:p-12">
        <div className={cn("flex w-full flex-col gap-5", wide ? "max-w-4xl" : "max-w-lg")}>
          {/* Celular y tablet: marca, paso y barra de avance */}
          <div className="flex flex-col gap-3 lg:hidden">
            <div className="flex items-center justify-between gap-3">
              <GlodMark />
              <span className="text-label-lg text-on-blue-muted">Paso {step} de {SIGNUP_STEPS.length}</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5" role="progressbar" aria-label={`Paso ${step} de ${SIGNUP_STEPS.length}: ${current.title}`}
              aria-valuemin={1} aria-valuemax={SIGNUP_STEPS.length} aria-valuenow={step}>
              {SIGNUP_STEPS.map((s, i) => <span key={s.title} className={cn("h-1.5 rounded-full", i < step ? "bg-on-app-bg" : "bg-app-border")} />)}
            </div>
          </div>
          {back ? (
            <Link href={back.href} className="-my-2 flex h-12 items-center gap-1 self-start text-label-lg text-on-blue-muted hover:text-on-app-bg lg:text-text-muted lg:hover:text-text-main">
              <ChevronLeft className="size-4" /> {back.label}
            </Link>
          ) : null}
          <Card eyebrow={`Paso ${step} de ${SIGNUP_STEPS.length} · ${current.title}`} title={title} description={description}>{children}</Card>
        </div>
      </main>
    </div>
  );
}

/**
 * Acciones de un paso largo. En celular quedan pegadas abajo (la acción principal siempre a la vista,
 * aunque el paso pida scroll); desde tablet vuelven a su lugar. Tiene que ser hijo directo del
 * contenedor alto del paso para que "pegue" mientras se hace scroll.
 */
export function StepActions({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:-mx-5 max-sm:-mb-5 max-sm:rounded-b-2xl max-sm:border-t max-sm:border-border-subtle max-sm:bg-surface max-sm:px-5 max-sm:pt-3 max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))]", className)}>
      {children}
    </div>
  );
}
