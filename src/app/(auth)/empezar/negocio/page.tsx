import { AuthShell } from "@/modules/core/tenants/components/auth-shell";
import { BusinessForm } from "@/modules/core/tenants/components/onboarding-forms";

export const metadata = { title: "Tu negocio" };

export default function Page() {
  return (
    <AuthShell eyebrow="Configurar negocio" title="Tu barbería" description="Así te van a ver tus clientes.">
      <BusinessForm />
    </AuthShell>
  );
}
