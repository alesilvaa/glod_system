import { Smartphone, Monitor, Tablet, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";

const PERSPECTIVES = [
  {
    role: "Cliente",
    icon: Smartphone,
    desc: "Saca número desde su celular y sigue su turno en vivo.",
    content: (
      <div className="flex flex-col items-center gap-3">
        <div className="rounded-xl bg-surface-tint px-5 py-3 text-center">
          <p className="text-label-sm text-text-muted">Tu turno</p>
          <p className="num text-display-kpi-mobile font-bold text-primary">#07</p>
        </div>
        <div className="flex items-center gap-3 rounded-lg bg-info-bg px-4 py-2 text-on-info-bg">
          <span className="text-body-md">2 antes</span>
          <span className="text-label-lg">≈ 15 min</span>
        </div>
        <div className="rounded-lg bg-primary px-4 py-2 text-center text-primary-foreground">
          <p className="text-body-md font-semibold">¡Te toca! Pasá al Sillón 2</p>
        </div>
      </div>
    ),
  },
  {
    role: "Barbero",
    icon: Smartphone,
    desc: "Llama al siguiente y registra lo que hizo desde el celular.",
    content: (
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-display text-headline-sm">Marcos</p>
            <p className="text-label-sm text-text-muted">Sillón 2</p>
          </div>
          <span className="rounded-full bg-success-bg px-3 py-1 text-label-sm text-on-success-bg">Disponible</span>
        </div>
        <div className="rounded-xl bg-primary px-4 py-3 text-center text-primary-foreground">
          <p className="text-body-lg font-semibold">Llamar siguiente (#07)</p>
        </div>
      </div>
    ),
  },
  {
    role: "Mostrador",
    icon: Tablet,
    desc: "Ve la fila entera, da número y cobra en 2 toques.",
    content: (
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3 rounded-lg bg-surface-tint p-3">
          <span className="num rounded-lg bg-primary px-2 py-1 text-headline-sm text-primary-foreground">#07</span>
          <div className="flex-1">
            <p className="font-display text-headline-sm">Carlos</p>
            <p className="text-label-sm text-text-muted">Corte + Barba</p>
          </div>
          <span className="num text-headline-sm text-primary">Gs. 80.000</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <span className="flex h-10 items-center justify-center rounded-lg bg-primary text-label-lg text-primary-foreground">Efectivo</span>
          <span className="flex h-10 items-center justify-center rounded-lg border border-border-subtle text-label-lg text-text-muted">Transfer.</span>
        </div>
        <div className="rounded-xl bg-primary px-4 py-3 text-center text-primary-foreground">
          <p className="text-body-lg font-semibold">Confirmar cobro · Gs. 80.000</p>
        </div>
      </div>
    ),
  },
  {
    role: "Dueño",
    icon: BarChart3,
    desc: "Reportes, caja y metas desde el panel o el celular.",
    content: (
      <div className="flex flex-col gap-3">
        <div className="text-center">
          <p className="text-label-sm text-text-muted">Hoy</p>
          <p className="num text-display-kpi font-bold text-primary">Gs. 1.850.000</p>
          <p className="text-label-lg text-text-muted">24 turnos · 3 barberos</p>
        </div>
        <div className="space-y-1 rounded-xl bg-surface-tint p-3">
          {[
            { name: "Marcos", pct: 45 },
            { name: "Diego", pct: 32 },
            { name: "Leo", pct: 23 },
          ].map((b) => (
            <div key={b.name} className="flex items-center gap-2">
              <span className="w-16 text-label-sm">{b.name}</span>
              <div className="h-2 flex-1 rounded-full bg-border-subtle">
                <div className="h-2 rounded-full bg-primary" style={{ width: `${b.pct}%` }} />
              </div>
              <span className="num w-8 text-right text-label-sm text-text-muted">{b.pct}%</span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-center gap-2 rounded-lg bg-success-bg px-3 py-2 text-on-success-bg">
          <span className="text-body-md font-medium">Caja cuadrada</span>
          <span>✓</span>
        </div>
      </div>
    ),
  },
];

/** Bloque 3: Las 4 perspectivas — cliente, barbero, mostrador, dueño. */
export function PerspectiveCards() {
  return (
    <section className="bg-surface">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 py-16 lg:gap-12 lg:px-10 lg:py-24">
        <header className="text-center">
          <p className="text-label-lg uppercase tracking-wider text-text-muted">Cada persona ve lo que necesita</p>
          <h2 className="mt-2 font-display text-headline-lg uppercase text-text-main lg:text-display-kpi">
            Cuatro roles, un sistema
          </h2>
        </header>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PERSPECTIVES.map((p) => {
            const Icon = p.icon;
            return (
              <article
                key={p.role}
                className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface p-5 text-text-main transition-shadow duration-200 hover:shadow-lg hover:shadow-black/5"
              >
                <header className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-surface-tint text-primary">
                    <Icon className="size-5" strokeWidth={1.75} />
                  </span>
                  <h3 className="font-display text-headline-sm uppercase">{p.role}</h3>
                </header>
                <p className="text-body-md text-text-muted">{p.desc}</p>
                <div className="mt-auto rounded-xl border border-border-subtle p-4">{p.content}</div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
