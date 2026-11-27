import { AuthShell } from "@/modules/core/tenants/components/auth-shell";
import { NewPasswordForm } from "@/modules/core/tenants/components/reset-forms";

export const metadata = { title: "Clave nueva" };

export default function Page() {
  return (
    <AuthShell eyebrow="Acceso seguro" title="Clave nueva" description="Elegí una contraseña de al menos 8 caracteres.">
      <NewPasswordForm />
    </AuthShell>
  );
}
