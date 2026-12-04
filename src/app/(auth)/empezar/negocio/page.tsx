import { Suspense } from "react";
import Link from "next/link";
import { LoadingState } from "@/components/states/states";
import { buttonVariants } from "@/components/ui/button";
import { publicEnv } from "@/lib/env";
import { selectBranch } from "@/modules/core/tenants/actions";
import { StepShell } from "@/modules/core/tenants/components/auth-shell";
import { BusinessStep } from "@/modules/core/tenants/components/onboarding-forms";
import { listAccess } from "@/modules/core/tenants/context";

export const metadata = { title: "Tu barbería" };

/**
 * Si ya es dueño de un negocio (volvió atrás, recargó o abrió el enlace del correo dos veces),
 * no mostramos otra vez el formulario: crear otro negocio tiene que ser a propósito.
 */
async function Content({ searchParams }: { searchParams: PageProps<"/empezar/negocio">["searchParams"] }) {
  const wantsAnother = (await searchParams).otro === "1";
  const owned = (await listAccess()).filter((o) => o.role === "owner");
  if (owned.length === 0 || wantsAnother) return <BusinessStep siteHost={new URL(publicEnv().NEXT_PUBLIC_SITE_URL).host} />;
  const org = owned[0];
  return (
    <StepShell step={2} title="Ya tenés una barbería" description={<>Creaste <strong>{org.orgName}</strong>. ¿Seguimos con esa?</>}>
      <div className="flex flex-col gap-3">
        <form action={selectBranch}>
          <input type="hidden" name="orgId" value={org.orgId} />
          <input type="hidden" name="branchId" value={org.branches[0].id} />
          <input type="hidden" name="next" value="/mostrador" />
          <button type="submit" className={buttonVariants({ size: "touch-lg", className: "w-full" })}>Ir a {org.orgName}</button>
        </form>
        <Link href="/empezar/negocio?otro=1" className="flex h-12 items-center justify-center text-label-lg text-primary">Crear otra barbería</Link>
      </div>
    </StepShell>
  );
}

export default function Page({ searchParams }: PageProps<"/empezar/negocio">) {
  return (
    <Suspense fallback={<StepShell step={2} title="Tu barbería"><LoadingState rows={3} surface="light" /></StepShell>}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
