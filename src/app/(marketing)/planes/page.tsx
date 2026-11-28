import { Suspense } from "react";
import Link from "next/link";
import { LoadingState } from "@/components/states/states";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PlanCards } from "@/modules/platform/billing/components/plan-cards";
import { getPlans } from "@/modules/platform/billing/queries";

export const metadata = { title: "Planes y precios" };

async function Plans() {
  const plans = await getPlans();
  return (
    <PlanCards plans={plans} action={() => (
      <Link href="/empezar" className={cn(buttonVariants({ size: "touch" }), "w-full")}>Probar 10 días gratis</Link>
    )} />
  );
}

export default function Page() {
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-8 p-4 py-10 lg:p-10">
      <header className="flex flex-col gap-2 text-center">
        <p className="text-label-lg uppercase tracking-wider text-on-blue-muted">10 días gratis · sin tarjeta</p>
        <h1 className="font-display text-headline-lg uppercase lg:text-display-kpi">Elegí tu plan Glød</h1>
        <p className="text-body-lg text-on-blue-muted">Todos los planes traen todo. Cambian las sucursales y los barberos.</p>
      </header>
      <Suspense fallback={<LoadingState rows={3} />}>
        <Plans />
      </Suspense>
      <p className="text-center text-body-md text-on-blue-muted">
        Agregados opcionales: agenda con horario (Gs. 45.000/mes), sucursal extra (Gs. 85.000/mes) y avisos por WhatsApp (próximamente).
      </p>
    </main>
  );
}
