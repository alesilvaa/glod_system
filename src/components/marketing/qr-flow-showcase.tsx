"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Simulación visual del flujo QR → número → seguimiento → TV */

const STEPS = [
  {
    id: "qr",
    label: "Escanea el QR",
    detail: "El cliente llega, escanea con la cámara y se abre el formulario en su celular.",
    visual: QrStep,
  },
  {
    id: "number",
    label: "Recibe su número",
    detail: "Pone su nombre, elige barbero si quiere, y al toque tiene su turno asignado.",
    visual: NumberStep,
  },
  {
    id: "track",
    label: "Sigue desde su celular",
    detail: "Ve cuántos hay antes, el tiempo estimado, y le avisa cuando le toca.",
    visual: TrackStep,
  },
  {
    id: "tv",
    label: "Lo ve en la TV del local",
    detail: "La pantalla de espera muestra el turno actual, los próximos y el QR para sumarse.",
    visual: TvStep,
  },
] as const;

function QrStep() {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex size-32 items-center justify-center rounded-2xl border-4 border-primary bg-surface-tint sm:size-36">
        <svg viewBox="0 0 100 100" className="size-24 text-primary sm:size-28">
          <rect x="10" y="10" width="30" height="30" rx="4" fill="currentColor" />
          <rect x="60" y="10" width="30" height="30" rx="4" fill="currentColor" />
          <rect x="10" y="60" width="30" height="30" rx="4" fill="currentColor" />
          <rect x="17" y="17" width="16" height="16" rx="2" fill="white" />
          <rect x="67" y="17" width="16" height="16" rx="2" fill="white" />
          <rect x="17" y="67" width="16" height="16" rx="2" fill="white" />
          <rect x="60" y="60" width="8" height="8" rx="1" fill="currentColor" />
          <rect x="72" y="60" width="8" height="8" rx="1" fill="currentColor" />
          <rect x="60" y="72" width="8" height="8" rx="1" fill="currentColor" />
          <rect x="84" y="72" width="8" height="8" rx="1" fill="currentColor" />
          <rect x="72" y="84" width="8" height="8" rx="1" fill="currentColor" />
          <rect x="48" y="10" width="6" height="6" rx="1" fill="currentColor" />
          <rect x="48" y="44" width="6" height="6" rx="1" fill="currentColor" />
          <rect x="10" y="48" width="6" height="6" rx="1" fill="currentColor" />
          <rect x="44" y="48" width="6" height="6" rx="1" fill="currentColor" />
        </svg>
      </div>
      <p className="font-display text-headline-sm uppercase text-primary">glod.manageopy.com/b/clasica</p>
    </div>
  );
}

function NumberStep() {
  return (
    <div className="flex flex-col items-center gap-2">
      <span className="rounded-full bg-success-bg px-4 py-1 text-label-sm font-medium text-on-success-bg">
        ✓ Número asignado
      </span>
      <span className="num text-[72px] leading-none font-bold text-primary sm:text-[88px]">#07</span>
      <p className="font-display text-headline-sm uppercase">Carlos</p>
      <p className="text-label-lg text-text-muted">Con Marcos · Sillón 2</p>
    </div>
  );
}

function TrackStep() {
  return (
    <div className="flex w-full max-w-[240px] flex-col gap-3">
      <div className="rounded-xl bg-surface-tint px-4 py-3 text-center">
        <p className="text-label-sm text-text-muted">Tu turno</p>
        <p className="num text-display-kpi-mobile font-bold text-primary">#07</p>
      </div>
      <div className="flex items-center justify-between rounded-xl bg-info-bg px-4 py-3 text-on-info-bg">
        <span className="text-body-md font-medium">2 personas antes</span>
        <span className="text-label-lg">≈ 15 min</span>
      </div>
      <div className="rounded-xl bg-primary px-4 py-3 text-center text-primary-foreground">
        <p className="text-body-lg font-semibold">¡Te toca! Pasá al Sillón 2</p>
      </div>
    </div>
  );
}

function TvStep() {
  return (
    <div className="flex w-full max-w-[320px] flex-col gap-2 rounded-xl bg-app-bg p-3 text-on-app-bg sm:max-w-[360px]">
      <div className="flex items-center justify-between text-label-sm text-on-blue-muted">
        <span className="font-display font-bold uppercase">Barbería Clásica</span>
        <span className="num">14:30 · 28/11</span>
      </div>
      <div className="flex items-center gap-3 rounded-lg bg-surface p-3 text-text-main">
        <span className="num rounded-lg bg-primary px-2 py-1 text-headline-lg text-primary-foreground">#07</span>
        <div>
          <p className="font-display text-headline-sm font-bold uppercase">Carlos</p>
          <p className="text-label-sm text-primary">Sillón 2 · Con Marcos</p>
        </div>
        <span className="ml-auto rounded-full bg-info-bg px-2 py-0.5 text-label-sm text-on-info-bg">Pasá</span>
      </div>
      <div className="flex gap-2">
        {[
          { no: 8, name: "Ana" },
          { no: 9, name: "Julio" },
        ].map((n) => (
          <div key={n.no} className="flex flex-1 items-center gap-2 rounded-lg bg-surface p-2 text-text-main">
            <span className="num text-label-lg font-bold">#{n.no}</span>
            <span className="text-label-sm">{n.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function QrFlowShowcase() {
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = setInterval(() => setActive((a) => (a + 1) % STEPS.length), 5000);
    return () => clearInterval(id);
  }, []);

  const Visual = STEPS[active].visual;

  return (
    <section className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 py-16 lg:gap-12 lg:px-10 lg:py-24">
      <header className="text-center">
        <p className="text-label-lg uppercase tracking-wider text-on-blue-muted">Desde el celular del cliente</p>
        <h2 className="mt-2 font-display text-headline-lg uppercase lg:text-display-kpi">
          Tu cliente saca número sin hacer fila
        </h2>
      </header>

      {/* Tabs */}
      <div className="flex flex-wrap justify-center gap-2">
        {STEPS.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setActive(i)}
            className={cn(
              "flex h-12 items-center gap-2 rounded-xl border px-4 text-label-lg transition-colors duration-150",
              i === active
                ? "border-primary bg-surface text-primary"
                : "border-app-border text-on-blue-muted hover:border-primary/50 hover:text-on-app-bg",
            )}
          >
            <span className="num font-bold">{i + 1}</span>
            {s.label}
          </button>
        ))}
      </div>

      {/* Visual */}
      <div ref={ref} className="flex flex-col items-center gap-6 lg:flex-row lg:items-start lg:gap-12">
        <div className="flex min-h-[300px] flex-1 items-center justify-center rounded-2xl bg-surface p-6 text-text-main sm:min-h-[340px]">
          <Visual />
        </div>
        <div className="flex flex-col justify-center gap-3 lg:max-w-sm lg:py-12">
          <span className="self-start rounded-full bg-app-bg-elevated px-4 py-1 text-label-sm text-on-blue-muted">
            Paso {active + 1} de {STEPS.length}
          </span>
          <h3 className="font-display text-headline-md uppercase">{STEPS[active].label}</h3>
          <p className="text-body-lg text-on-blue-muted">{STEPS[active].detail}</p>
        </div>
      </div>
    </section>
  );
}
