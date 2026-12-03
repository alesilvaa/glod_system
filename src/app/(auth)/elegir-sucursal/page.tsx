import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ArrowRight, LogOut } from "lucide-react";
import { GlodMark } from "@/components/layout/glod-mark";
import { EmptyState, LoadingState } from "@/components/states/states";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { selectBranch, signOut } from "@/modules/core/tenants/actions";
import { getContext, getUser, listAccess } from "@/modules/core/tenants/context";
import { ROLE_LABELS, safeNext } from "@/modules/core/tenants";

export const metadata = { title: "Elegir sucursal" };

async function BranchPicker({ searchParams }: { searchParams: PageProps<"/elegir-sucursal">["searchParams"] }) {
  const user = await getUser();
  if (!user) redirect("/ingresar?next=/elegir-sucursal");
  const raw = (await searchParams).next;
  const next = safeNext(typeof raw === "string" ? raw : null) ?? "";
  const [access, current] = await Promise.all([listAccess(), getContext()]);
  const total = access.reduce((n, o) => n + o.branches.length, 0);

  if (total === 0) {
    return (
      <EmptyState
        title="Tu cuenta todavía no tiene sucursales"
        description="Pedile al dueño del negocio que te invite, o creá tu propio negocio."
        action={<Link href="/empezar" className={buttonVariants({ size: "touch" })}>Crear mi negocio</Link>}
      />
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <div>
        <p className="text-label-sm uppercase tracking-wider text-primary">Tus sucursales</p>
        <h1 className="mt-1 font-display text-headline-lg uppercase">¿A qué sucursal querés entrar?</h1>
        <p className="mt-1 text-body-md text-text-muted">
          Tu cuenta tiene acceso a {total} {total === 1 ? "sucursal" : "sucursales"}.
        </p>
      </div>
      {access.map((org) => (
        <section key={org.orgId} className="flex flex-col gap-4" aria-label={org.orgName}>
          {access.length > 1 ? <h2 className="font-display text-headline-md uppercase">{org.orgName}</h2> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            {org.branches.map((b) => {
              const isCurrent = current?.org.id === org.orgId && current.branch.id === b.id;
              return (
                <form key={b.id} action={selectBranch}>
                  <input type="hidden" name="orgId" value={org.orgId} />
                  <input type="hidden" name="branchId" value={b.id} />
                  <input type="hidden" name="next" value={next} />
                  <button
                    type="submit"
                    className={`group glod-enter flex w-full flex-col gap-3 rounded-2xl border bg-surface p-6 text-left shadow-[0_8px_24px_-18px_rgba(15,41,107,0.22)] transition-[border-color,box-shadow,transform] duration-200 ease-[var(--ease-glod)] hover:-translate-y-0.5 hover:border-primary hover:shadow-[0_14px_32px_-16px_rgba(15,41,107,0.28)] active:scale-[0.99] ${isCurrent ? "border-2 border-primary" : "border-border-subtle"}`}
                  >
                    <div className="flex items-center justify-between text-label-sm">
                      <span className="rounded-full bg-success-bg px-3 py-1 text-on-success-bg">
                        {b.activeStaff} {b.activeStaff === 1 ? "barbero activo" : "barberos activos"}
                      </span>
                      <span className="text-primary">Rol: {ROLE_LABELS[org.role]}</span>
                    </div>
                    <span className="font-display text-headline-md uppercase">{b.name}</span>
                    {b.address ? <span className="text-body-md text-text-muted">{b.address}</span> : null}
                    <span className="flex items-center gap-2 text-body-md font-medium text-primary">
                      Entrar al local <ArrowRight className="size-4 transition-transform duration-200 ease-[var(--ease-glod)] group-hover:translate-x-1" />
                    </span>
                  </button>
                </form>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

export default function Page({ searchParams }: PageProps<"/elegir-sucursal">) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-surface-tint text-text-main">
      <header className="flex items-center justify-between bg-app-bg px-4 py-3 text-on-app-bg">
        <GlodMark />
        <form action={signOut}>
          <Button type="submit" size="touch" variant="ghost" className="text-on-app-bg hover:bg-app-bg-elevated hover:text-on-app-bg">
            <LogOut strokeWidth={1.75} /> Cambiar cuenta
          </Button>
        </form>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center p-6">
        <Suspense fallback={<LoadingState rows={2} surface="light" label="Cargando tus sucursales…" />}>
          <BranchPicker searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
