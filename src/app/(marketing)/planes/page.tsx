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
  return <PlanCards plans={plans} action={() => (
    <Link href="/empezar" className={cn(buttonVariants({ size: "touch" }), "w-full")}>Probar 10 días gratis</Link>
  )} />;
}

export default function Page() {
  return (
    <main id="contenido" tabIndex={-1} className="mx-auto flex w-full max-w-[1360px] flex-1 scroll-mt-20 flex-col gap-9 px-5 py-12 sm:px-8 lg:px-12 lg:py-18">
      <header className="mx-auto max-w-2xl text-center">
        <p className="mb-4 text-sm font-semibold text-[#c1ceff]">10 días gratis, sin tarjeta</p>
        <h1 className="text-[clamp(2.5rem,6vw,4.5rem)] leading-[1.02] font-semibold tracking-[-0.06em]">Elegí tu plan Glød</h1>
        <p className="mt-5 text-base leading-7 text-[#c6cfe8] sm:text-lg">Todos los planes incluyen turnos por QR, seguimiento desde el celular, pantalla del local y caja. Compará las funciones y los límites de cada plan.</p>
      </header>
      <Suspense fallback={<LoadingState rows={3} />}>
        <Plans />
      </Suspense>
    </main>
  );
}
