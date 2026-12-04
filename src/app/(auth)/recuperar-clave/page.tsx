import { AuthShell } from "@/modules/core/tenants/components/auth-shell";
import { RequestResetForm } from "@/modules/core/tenants/components/reset-forms";

export const metadata = { title: "Recuperar clave" };

export default function Page() {
  return (
    <AuthShell title="Recuperá tu clave"
      description="Escribí el correo de tu cuenta y te mandamos un enlace para crear una clave nueva.">
      <RequestResetForm />
    </AuthShell>
  );
}
