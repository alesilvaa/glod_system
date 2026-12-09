import { AuthShell } from "@/modules/core/tenants/components/auth-shell";
import { LoginForm } from "@/modules/core/tenants/components/login-form";

export const metadata = { title: "Ingresar" };

export default function Page() {
  return (
    <AuthShell title="Ingresá a Glød" description="Con el correo y la contraseña de tu cuenta."
      footer={<>¿Trabajás en una barbería que ya usa Glød? Pedile al dueño que te invite desde <strong>Usuarios</strong>: te llega un correo para crear tu clave.</>}>
      <LoginForm />
    </AuthShell>
  );
}
