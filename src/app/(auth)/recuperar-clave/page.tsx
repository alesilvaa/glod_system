import { AuthShell } from "@/modules/core/tenants/components/auth-shell";
import { RequestResetForm } from "@/modules/core/tenants/components/reset-forms";

export const metadata = { title: "Recuperar clave" };

export default function Page() {
  return (
    <AuthShell eyebrow="Acceso seguro" title="Recuperar clave"
      description="Te mandamos un enlace a tu correo para que crees una clave nueva.">
      <RequestResetForm />
    </AuthShell>
  );
}
