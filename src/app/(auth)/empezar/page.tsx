import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthShell } from "@/modules/core/tenants/components/auth-shell";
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
    <AuthShell eyebrow="10 días gratis · sin tarjeta" title="Creá tu cuenta" description="En 3 pasos tenés la fila de tu barbería funcionando.">
      <Suspense fallback={null}><SkipIfSignedIn /></Suspense>
      <SignUpForm />
    </AuthShell>
  );
}
