import { Suspense } from "react";
import { redirect } from "next/navigation";
import { StepShell } from "@/modules/core/tenants/components/auth-shell";
import { SignUpForm } from "@/modules/core/tenants/components/onboarding-forms";
import { getUser } from "@/modules/core/tenants/context";

export const metadata = { title: "Probá Glød gratis" };

/** Con sesión iniciada no hace falta crear cuenta: se sigue con el negocio. */
async function SkipIfSignedIn() {
  if (await getUser()) redirect("/empezar/negocio");
  return null;
}

export default function Page() {
  return (
    <StepShell step={1} title="Creá tu cuenta" description="Empezás tu prueba gratis de 10 días. No te pedimos tarjeta.">
      <Suspense fallback={null}><SkipIfSignedIn /></Suspense>
      <SignUpForm />
    </StepShell>
  );
}
