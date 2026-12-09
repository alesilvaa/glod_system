import { AuthShell } from "@/modules/core/tenants/components/auth-shell";
import { NewPasswordForm } from "@/modules/core/tenants/components/reset-forms";

export const metadata = { title: "Clave nueva" };

export default function Page() {
  return (
    <AuthShell title="Tu clave nueva" description="Elegí una contraseña de al menos 8 caracteres. Después entrás directo.">
      <NewPasswordForm />
    </AuthShell>
  );
}
