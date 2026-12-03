import { Suspense } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { selectBranch } from "@/modules/core/tenants/actions";
import { AuthShell } from "@/modules/core/tenants/components/auth-shell";
import { BusinessForm } from "@/modules/core/tenants/components/onboarding-forms";
import { listAccess } from "@/modules/core/tenants/context";

export const metadata = { title: "Tu negocio" };

/**
 * Si ya es dueño de un negocio (volvió atrás, recargó o abrió el enlace del correo dos veces),
 * no mostramos otra vez el formulario: crear otro negocio tiene que ser a propósito.
 */
async function Content({ searchParams }: { searchParams: PageProps<"/empezar/negocio">["searchParams"] }) {
  const wantsAnother = (await searchParams).otro === "1";
  const owned = (await listAccess()).filter((o) => o.role === "owner");
  if (owned.length === 0 || wantsAnother) return <BusinessForm />;
  const org = owned[0];
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body-md">Ya creaste <strong>{org.orgName}</strong>. ¿Querés seguir con ese?</p>
      <form action={selectBranch}>
        <input type="hidden" name="orgId" value={org.orgId} />
        <input type="hidden" name="branchId" value={org.branches[0].id} />
        <input type="hidden" name="next" value="/mostrador" />
        <button type="submit" className={buttonVariants({ size: "touch-lg", className: "w-full" })}>Ir a {org.orgName}</button>
      </form>
      <Link href="/empezar/negocio?otro=1" className="flex h-12 items-center justify-center text-label-lg text-primary">Crear otro negocio</Link>
    </div>
  );
}

export default function Page({ searchParams }: PageProps<"/empezar/negocio">) {
  return (
    <AuthShell eyebrow="Configurar negocio" title="Tu barbería" description="Así te van a ver tus clientes.">
      <Suspense fallback={null}>
        <Content searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
