import { Suspense } from "react";
import { AuthShell } from "@/modules/core/tenants/components/auth-shell";
import { StarterTeamForm } from "@/modules/core/tenants/components/onboarding-forms";
import { requireContext } from "@/modules/core/tenants/context";
import { limit } from "@/modules/platform/entitlements";

export const metadata = { title: "Tu equipo" };

async function Content() {
  const ctx = await requireContext("/empezar/equipo");
  const max = limit(ctx.entitlements, "max_staff");
  return <StarterTeamForm maxStaff={Number.isFinite(max) ? max : null} />;
}

export default function Page() {
  return (
    <AuthShell eyebrow="Último paso" title="Tu equipo" description="Cargá a tus barberos y lo que cobrás. Lleva un minuto.">
      <Suspense fallback={null}>
        <Content />
      </Suspense>
    </AuthShell>
  );
}
