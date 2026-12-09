import { Suspense } from "react";
import Link from "next/link";
import { DrawCheck, MaskReveal } from "@/components/motion/primitives";
import { LoadingState } from "@/components/states/states";
import { buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { StepActions, StepShell } from "@/modules/core/tenants/components/auth-shell";
import { WelcomeGuide } from "@/modules/core/tenants/components/welcome-guide";
import { requireContext } from "@/modules/core/tenants/context";
import { lastIncludedDay } from "@/modules/platform/entitlements";

export const metadata = { title: "Cómo se usa Glød" };

async function Content() {
  const ctx = await requireContext("/empezar/listo");
  const trialEnd = ctx.entitlements.status === "trialing" && ctx.entitlements.endsAt ? formatDate(lastIncludedDay(ctx.entitlements.endsAt)) : null;
  return (
    // Celular: "Abrir mi fila" queda pegado abajo (último, para que cierre la tarjeta). Escritorio: los dos botones a la derecha.
    <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
      <MaskReveal y={6} className="w-full">
        <div className="flex items-center gap-3 rounded-xl border border-success/20 bg-success-bg/60 px-4 py-3 text-label-lg text-on-success-bg">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-success text-white">
            <DrawCheck className="size-3.5" strokeWidth={2.5} />
          </span>
          <span>
            Listo para operar en <strong>{ctx.org.name}</strong>. Ya podés dar tu primer número.
          </span>
        </div>
      </MaskReveal>
      <div className="w-full pb-2"><WelcomeGuide /></div>
      <Link href="/panel/qr" className={buttonVariants({ variant: "secondary", size: "touch-lg", className: "w-full max-sm:order-1 sm:w-auto" })}>Imprimir el cartel QR</Link>
      <StepActions className="max-sm:order-3">
        <Link href="/mostrador" className={buttonVariants({ size: "touch-lg", className: "w-full sm:w-auto sm:px-10" })}>Abrir mi fila</Link>
      </StepActions>
      <p className="w-full text-label-lg text-text-muted max-sm:order-2">
        {trialEnd ? `Tu prueba gratis dura hasta el ${trialEnd}. ` : ""}
        Cuando quieras, <Link href="/panel/equipo?vista=accesos" className="py-3 font-medium text-primary underline-offset-4 hover:underline">invitá a tu equipo</Link> para que cada barbero vea su fila en el celular.
      </p>
    </div>
  );
}

export default function Page() {
  return (
    <StepShell step={4} wide title="¡Tu barbería está lista!" description="Así es un día con Glød. Todo pasa en la pantalla Fila.">
      <Suspense fallback={<LoadingState rows={3} surface="light" />}>
        <Content />
      </Suspense>
    </StepShell>
  );
}
