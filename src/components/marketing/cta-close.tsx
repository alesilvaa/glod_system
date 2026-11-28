import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Bloque 6: CTA final — cierre de caja como cierre narrativo. */
export function CtaClose() {
  return (
    <section className="mx-auto flex w-full max-w-[1200px] flex-col items-center gap-8 px-4 py-16 lg:px-10 lg:py-24">
      {/* Mini cierre de caja */}
      <div className="w-full max-w-sm rounded-2xl bg-surface p-6 text-text-main">
        <p className="mb-1 text-center text-label-sm uppercase tracking-wider text-text-muted">Cierre de caja</p>
        <p className="num text-center text-display-kpi font-bold text-primary">Gs. 1.850.000</p>
        <div className="mt-4 space-y-2 border-t border-border-subtle pt-4 text-body-md">
          <div className="flex justify-between">
            <span className="text-text-muted">Turnos</span>
            <span className="num font-medium">24</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-muted">Barberos</span>
            <span className="num font-medium">3</span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-success-bg px-3 py-1.5 text-on-success-bg">
            <span>Diferencia</span>
            <span className="num font-bold">Gs. 0 ✓</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center gap-3 text-center">
        <h2 className="font-display text-headline-lg uppercase lg:text-display-kpi">
          Ese es el final del día con Glød
        </h2>
        <p className="text-body-lg text-on-blue-muted">Empezá el tuyo. 10 días gratis, sin tarjeta.</p>
      </div>

      <Link
        href="/empezar"
        className={cn(buttonVariants({ size: "touch-lg" }), "bg-surface text-primary hover:bg-surface-tint")}
      >
        Crear mi cuenta gratis
      </Link>
    </section>
  );
}
