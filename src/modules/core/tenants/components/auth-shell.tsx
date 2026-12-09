import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ChevronLeft } from "lucide-react";
import { GlodMark } from "@/components/layout/glod-mark";
import { DrawCheck, MaskReveal } from "@/components/motion/primitives";
import { cn } from "@/lib/utils";

function Card({ eyebrow, title, description, children }: { eyebrow?: string; title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <MaskReveal y={8} duration={0.34}>
      <section className="rounded-2xl border border-border-subtle bg-surface p-5 text-text-main shadow-[0_16px_40px_-28px_rgba(11,24,54,0.22)] sm:p-7">
        {eyebrow ? <p className="text-label-sm font-semibold uppercase tracking-wider text-primary">{eyebrow}</p> : null}
        <h1 className="mt-0.5 font-display text-headline-lg uppercase">{title}</h1>
        {description ? <p className="mt-1 text-label-lg text-text-muted sm:text-body-md">{description}</p> : null}
        <div className="mt-5">{children}</div>
      </section>
    </MaskReveal>
  );
}

/**
 * Pantalla de acceso (ingresar, recuperar clave, invitación): fotografía a sangre limpia y nítida
 * a la izquierda; formulario despejado a la derecha.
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
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#0b1836] p-11 lg:flex">
        <Image
          src="/barberia-glod.webp"
          alt=""
          fill
          priority
          sizes="45vw"
          className="object-cover object-center"
        />
        {/* Viñetas limpias solo en los extremos para sostener la tipografía sin ensuciar la foto */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-[#081227]/85 via-[#081227]/35 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-[#081227]/95 via-[#081227]/70 to-transparent"
        />

        <div className="relative z-10">
          <Link href="/" className="inline-block transition-opacity hover:opacity-85">
            <GlodMark subtitle="Gestión para barberías · Paraguay" />
          </Link>
        </div>

        <MaskReveal delay={0.08} y={10} className="relative z-10 flex flex-col gap-3">
          <h2 className="max-w-[14ch] font-display text-[46px] leading-[1.02] font-bold uppercase text-white">
            La sala en orden, <span className="text-[#f5c96b]">la caja al día</span>
          </h2>
          <p className="max-w-[38ch] text-body-md text-white/80">
            Turnos por orden de llegada, pantalla TV en vivo y cierre de caja sin cuadernos.
          </p>
          <p className="mt-2 border-t border-white/15 pt-4 text-label-lg text-white/75">
            10 días gratis · sin tarjeta · planes desde <strong className="font-semibold text-white">Gs. 99.000/mes</strong>
          </p>
        </MaskReveal>
      </aside>

      <main className="flex flex-col items-center bg-[#0b1836] px-4 pt-4 pb-6 sm:justify-center sm:py-8 lg:bg-[#f5f7fb] lg:px-10">
        <div className="flex w-full max-w-md flex-col gap-4">
          <div className="lg:hidden">
            <Link href="/" aria-label="Volver al inicio de GLØD">
              <GlodMark subtitle="Gestión para barberías · Paraguay" />
            </Link>
          </div>
          <Link
            href="/"
            className="hidden items-center gap-1.5 self-start text-label-lg text-text-muted transition-colors hover:text-text-main lg:inline-flex"
          >
            <ArrowLeft className="size-4" aria-hidden /> Volver al inicio
          </Link>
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
 * Marco del registro. Escritorio: stepper arquitectónico limpio en azul Glød profundo;
 * debajo, vista previa en vivo o fotografía nítida sin overlays. Celular: barra de progreso.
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
      <aside className="hidden flex-col gap-8 bg-[#0b1836] p-8 text-white lg:flex xl:p-10">
        <Link href="/" className="inline-block self-start transition-opacity hover:opacity-85">
          <GlodMark subtitle="Armá tu barbería · 10 días gratis" />
        </Link>

        <ol aria-label="Pasos del registro" className="relative flex flex-col gap-1">
          {SIGNUP_STEPS.map((s, i) => {
            const n = i + 1;
            const state = n < step ? "done" : n === step ? "current" : "next";
            const isLast = i === SIGNUP_STEPS.length - 1;
            return (
              <li
                key={s.title}
                aria-current={state === "current" ? "step" : undefined}
                className={cn(
                  "relative flex items-start gap-3.5 rounded-xl px-3 py-2.5 transition-colors duration-200",
                  state === "current" && "bg-white/[0.07]",
                )}
              >
                {!isLast ? (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute left-[27px] top-[44px] bottom-[-4px] w-px transition-colors duration-300",
                      state === "done" ? "bg-[#f5c96b]" : "bg-white/15",
                    )}
                  />
                ) : null}
                <span
                  aria-hidden
                  className={cn(
                    "relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-label-lg font-semibold transition-all duration-200",
                    state === "done" && "bg-[#f5c96b] text-[#0b1836]",
                    state === "current" && "bg-white text-[#0b1836] ring-4 ring-white/15",
                    state === "next" && "border border-white/25 bg-[#0b1836] text-white/55",
                  )}
                >
                  {state === "done" ? <DrawCheck className="size-4" strokeWidth={2.5} /> : n}
                </span>
                <span className="flex flex-col pt-0.5">
                  <span className={cn("text-body-md transition-colors", state === "next" ? "text-white/55" : "font-semibold text-white")}>
                    {s.title}
                    <span className="sr-only">{state === "done" ? " (hecho)" : state === "current" ? " (paso actual)" : ""}</span>
                  </span>
                  <span className="mt-0.5 text-label-sm leading-relaxed text-white/60">{s.hint}</span>
                </span>
              </li>
            );
          })}
        </ol>

        <div className="mt-auto">
          {aside ? (
            aside
          ) : step === 1 ? (
            <figure className="flex flex-col gap-2.5 [@media(max-height:820px)]:hidden">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/10">
                <Image
                  src="/glod-qr-counter.webp"
                  alt="Cliente escaneando el código QR en el mostrador de la barbería"
                  fill
                  sizes="360px"
                  className="object-cover object-center"
                />
              </div>
              <figcaption className="text-label-sm text-white/60">
                Sin tarjeta. Empezás a operar en menos de tres minutos.
              </figcaption>
            </figure>
          ) : (
            <p className="border-t border-white/12 pt-5 text-label-lg text-white/65">
              Sin tarjeta. Si no te sirve, no pagás nada.
            </p>
          )}
        </div>
      </aside>

      <main className="flex flex-col items-center bg-[#0b1836] px-4 pt-4 pb-6 sm:py-8 lg:justify-center lg:bg-[#f5f7fb] lg:px-10">
        <div className={cn("flex w-full flex-col gap-4", wide ? "max-w-4xl" : "max-w-lg")}>
          {/* Celular y tablet: marca, paso y barra de avance */}
          <div className="flex flex-col gap-2.5 lg:hidden">
            <div className="flex items-center justify-between gap-3">
              <Link href="/" aria-label="Volver al inicio de GLØD"><GlodMark /></Link>
              <span className="text-label-lg text-white/75">Paso {step} de {SIGNUP_STEPS.length}</span>
            </div>
            <div
              className="grid grid-cols-4 gap-1.5"
              role="progressbar"
              aria-label={`Paso ${step} de ${SIGNUP_STEPS.length}: ${current.title}`}
              aria-valuemin={1}
              aria-valuemax={SIGNUP_STEPS.length}
              aria-valuenow={step}
            >
              {SIGNUP_STEPS.map((s, i) => (
                <span
                  key={s.title}
                  className={cn(
                    "h-1.5 rounded-full transition-colors duration-300",
                    i < step ? "bg-[#f5c96b]" : "bg-white/15",
                  )}
                />
              ))}
            </div>
          </div>
          {back ? (
            <Link href={back.href} className="-my-2 flex h-12 items-center gap-1 self-start text-label-lg text-white/75 hover:text-white lg:text-text-muted lg:hover:text-text-main">
              <ChevronLeft className="size-4" /> {back.label}
            </Link>
          ) : step === 1 ? (
            <Link
              href="/"
              className="hidden items-center gap-1.5 self-start text-label-lg text-text-muted transition-colors hover:text-text-main lg:inline-flex"
            >
              <ArrowLeft className="size-4" aria-hidden /> Volver al inicio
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
 * aunque el paso pida scroll); desde tablet vuelven a su lugar.
 */
export function StepActions({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:-mx-6 max-sm:-mb-6 max-sm:rounded-b-2xl max-sm:border-t max-sm:border-border-subtle max-sm:bg-surface/95 max-sm:backdrop-blur-md max-sm:px-6 max-sm:pt-3 max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))]", className)}>
      {children}
    </div>
  );
}
