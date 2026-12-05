import { Suspense } from "react";
import Link from "next/link";
import { MaskReveal } from "@/components/motion/primitives";
import { LoadingState } from "@/components/states/states";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PlanCards } from "@/modules/platform/billing/components/plan-cards";
import { getPlans } from "@/modules/platform/billing/queries";

export const metadata = { title: "Planes y precios" };

async function Plans() {
  const plans = await getPlans();
  return <PlanCards plans={plans} action={() => (
    <Link href="/empezar" className={cn(buttonVariants({ size: "touch" }), "w-full")}>Probar 10 días gratis</Link>
  )} />;
}

export default function Page() {
  return (
    <main id="contenido" tabIndex={-1} className="glod-container glod-plans-page scroll-mt-20">
      <MaskReveal y={8}>
        <header>
          <p className="glod-eyebrow"><span aria-hidden /> 10 días gratis, sin tarjeta</p>
          <h1>Elegí tu plan GLØD</h1>
          <p>Todos los planes incluyen catálogo, equipo, turnos por QR, caja y reporte diario. Compará las funciones y los límites de cada plan.</p>
        </header>
      </MaskReveal>
      <Suspense fallback={<LoadingState rows={3} surface="light" label="Cargando planes…" />}>
        <Plans />
      </Suspense>
    </main>
  );
}
