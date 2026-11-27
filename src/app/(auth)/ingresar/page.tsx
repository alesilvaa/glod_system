import { AuthShell } from "@/modules/core/tenants/components/auth-shell";
import { LoginForm } from "@/modules/core/tenants/components/login-form";

export const metadata = { title: "Iniciar sesión" };

export default function Page() {
  return (
    <AuthShell eyebrow="Acceso seguro" title="Iniciar sesión" description="Ingresá con tu cuenta para abrir tu sucursal.">
      <LoginForm />
    </AuthShell>
  );
}
