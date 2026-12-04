import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoadingState } from "@/components/states/states";
import { StepShell } from "@/modules/core/tenants/components/auth-shell";
import { ConfirmCodeForm } from "@/modules/core/tenants/components/onboarding-forms";
import { getUser } from "@/modules/core/tenants/context";
import { pendingSignupEmail } from "@/modules/core/tenants/onboarding-actions";

export const metadata = { title: "Confirmá tu correo" };

/** El correo pendiente viene de una cookie (no de la URL). Sin correo pendiente, vuelve al paso 1. */
async function Content() {
  if (await getUser()) redirect("/empezar/negocio");
  const email = await pendingSignupEmail();
  if (!email) redirect("/empezar");
  return (
    <>
      <p className="-mt-3 mb-5 text-body-md text-text-muted">Te mandamos un código a <strong className="block break-all text-text-main">{email}</strong>Escribilo acá para seguir.</p>
      <ConfirmCodeForm email={email} />
    </>
  );
}

export default function Page() {
  return (
    <StepShell step={1} title="Revisá tu correo">
      <Suspense fallback={<LoadingState rows={2} surface="light" />}>
        <Content />
      </Suspense>
    </StepShell>
  );
}
