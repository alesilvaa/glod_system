import { AuthShell } from "@/modules/core/tenants/components/auth-shell";
import { StarterTeamForm } from "@/modules/core/tenants/components/onboarding-forms";

export const metadata = { title: "Tu equipo" };

export default function Page() {
  return (
    <AuthShell eyebrow="Último paso" title="Tu equipo" description="Cargá a tus barberos y lo que cobrás. Lleva un minuto.">
      <StarterTeamForm />
    </AuthShell>
  );
}
