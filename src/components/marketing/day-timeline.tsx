import { cn } from "@/lib/utils";

const MOMENTS = [
  { time: "08:00", title: "Abrís la caja", desc: "Fondo inicial y a trabajar.", color: "bg-success-bg text-on-success-bg" },
  { time: "09:15", title: "Llega Carlos", desc: "Escanea el QR, saca el #07 y espera sentado.", color: "bg-info-bg text-on-info-bg" },
  { time: "11:30", title: "Marcos llama", desc: "\"Llamar siguiente (#12)\" desde su celular.", color: "bg-primary text-primary-foreground" },
  { time: "14:00", title: "Cobro rápido", desc: "Corte + barba, Gs. 80.000 en 2 toques.", color: "bg-surface-tint text-text-main" },
  { time: "19:00", title: "Cerrás la caja", desc: "Gs. 1.850.000 — todo cuadra.", color: "bg-success-bg text-on-success-bg" },
];

/** Bloque 2: Secuencia del día — cómo se ve un día real con Glød. */
export function DayTimeline() {
  return (
    <section className="mx-auto w-full max-w-[1200px] px-4 py-16 lg:px-10 lg:py-24">
      <header className="mb-10 text-center lg:mb-14">
        <p className="text-label-lg uppercase tracking-wider text-on-blue-muted">De la apertura al cierre</p>
        <h2 className="mt-2 font-display text-headline-lg uppercase lg:text-display-kpi">
          Así se ve un día con Glød
        </h2>
      </header>

      {/* Mobile: vertical */}
      <ol className="relative flex flex-col gap-8 pl-8 before:absolute before:left-3 before:top-2 before:h-[calc(100%-16px)] before:w-0.5 before:bg-app-border lg:hidden">
        {MOMENTS.map((m, i) => (
          <li key={m.time} className="relative flex flex-col gap-2">
            <span className="absolute -left-8 top-0.5 flex size-6 items-center justify-center rounded-full bg-app-bg-elevated ring-2 ring-app-border">
              <span className="size-2 rounded-full bg-primary" />
            </span>
            <span className="num text-label-lg text-on-blue-muted">{m.time}</span>
            <div className="rounded-xl bg-surface p-4 text-text-main">
              <span className={cn("mb-2 inline-block rounded-full px-3 py-0.5 text-label-sm", m.color)}>{m.title}</span>
              <p className="text-body-md text-text-muted">{m.desc}</p>
            </div>
          </li>
        ))}
      </ol>

      {/* Desktop: horizontal */}
      <ol className="hidden grid-cols-5 gap-4 lg:grid">
        {MOMENTS.map((m) => (
          <li key={m.time} className="flex flex-col items-center gap-3 text-center">
            <span className="num text-headline-md text-on-blue-muted">{m.time}</span>
            <span className="h-px w-full bg-app-border" />
            <span className="flex size-4 items-center justify-center rounded-full bg-primary ring-4 ring-app-bg-elevated" />
            <div className="flex flex-col gap-2 rounded-xl bg-surface p-4 text-text-main">
              <span className={cn("self-center rounded-full px-3 py-0.5 text-label-sm whitespace-nowrap", m.color)}>
                {m.title}
              </span>
              <p className="text-body-md text-text-muted">{m.desc}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
