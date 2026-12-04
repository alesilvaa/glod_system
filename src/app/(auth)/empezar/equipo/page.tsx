import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { StepShell } from "@/modules/core/tenants/components/auth-shell";
import { StarterTeamForm } from "@/modules/core/tenants/components/onboarding-forms";
import { getUser, requireContext } from "@/modules/core/tenants/context";
import { limit } from "@/modules/platform/entitlements";

export const metadata = { title: "Tu equipo" };

async function Content() {
  const [ctx, user] = await Promise.all([requireContext("/empezar/equipo"), getUser()]);
  const max = limit(ctx.entitlements, "max_staff");
  return <StarterTeamForm maxStaff={Number.isFinite(max) ? max : null} ownerName={user?.name ?? ""} />;
}

export default function Page() {
  return (
    <StepShell step={3} wide title="Tu equipo" description="Quién corta y cuánto cobrás. Lleva un minuto y lo podés cambiar cuando quieras."
      back={{ href: "/empezar/negocio", label: "Tu barbería" }}>
      <Suspense fallback={<LoadingState rows={4} surface="light" />}>
        <Content />
      </Suspense>
    </StepShell>
  );
}
