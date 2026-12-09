import type { ReactNode } from "react";
import { ForbiddenState } from "@/components/states/states";
import { requireContext, type AppContext } from "@/modules/core/tenants/context";
import { SURFACE_ROLES, type Surface } from "@/modules/core/tenants";
import { AppHeader } from "./app-header";
import { DashboardShell } from "./dashboard-shell";
import { SubscriptionBanner } from "./subscription-banner";

/** Dueño y encargado ven todo dentro del panel (menú lateral), también el mostrador. */
function isManagerView(ctx: AppContext) {
  return ctx.role === "owner" || ctx.role === "manager";
}

function Frame({ ctx, shell, children }: { ctx: AppContext; shell: boolean; children: ReactNode }) {
  // El aviso de la prueba y del plan es para el dueño; al equipo solo le llega si la cuenta no puede operar.
  const owner = ctx.role === "owner";
  const banner = owner || ctx.entitlements.phase === "grace" || ctx.entitlements.phase === "read_only"
    ? <SubscriptionBanner ent={ctx.entitlements} isOwner={owner} /> : null;
  if (shell) return <DashboardShell ctx={ctx} banner={banner}>{children}</DashboardShell>;
  // El cajero y el barbero usan sus superficies a pantalla completa (tablet / celular).
  return (
    <div className="flex min-h-dvh flex-col bg-app-bg">
      <AppHeader ctx={ctx} />
      {banner}
      {children}
    </div>
  );
}

/** Qué se muestra dentro del marco: la página, o el aviso de cuenta cancelada / sin permiso. */
function gated(ctx: AppContext, surface: Surface, children: ReactNode) {
  const allowed = (SURFACE_ROLES[surface] as readonly string[]).includes(ctx.role);
  // Cuenta cancelada: el dueño entra en solo lectura (para ver "Mi plan" y reactivar); el resto no.
  if (ctx.entitlements.phase === "canceled" && ctx.role !== "owner") {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <ForbiddenState className="max-w-md" title="La cuenta de este negocio está cancelada"
          description="Pedile al dueño que reactive la cuenta." />
      </main>
    );
  }
  if (!allowed) {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <ForbiddenState className="max-w-md" />
      </main>
    );
  }
  return children;
}

/**
 * Marco compartido del panel y el mostrador. Vive en el layout de `(app)`, por encima de los dos
 * grupos, así el menú lateral no se desmonta al pasar de /panel a /mostrador (y viceversa).
 * Va siempre dentro de <Suspense> (lee cookies).
 */
export async function AppFrame({ children }: { children: ReactNode }) {
  const ctx = await requireContext();
  return <Frame ctx={ctx} shell={isManagerView(ctx)}>{children}</Frame>;
}

/**
 * Permiso de una superficie dentro de AppFrame (solo el contenido, sin marco).
 * Solo decide qué mostrar: los permisos reales los aplica la base (RLS/RPC).
 */
export async function SurfaceGate({ surface, path, children }: { surface: Surface; path: string; children: ReactNode }) {
  const ctx = await requireContext(path);
  return gated(ctx, surface, children);
}

/**
 * Sesión + sucursal + rol, con su propio marco. Para superficies que no comparten el menú
 * del panel (la fila del barbero). Va siempre dentro de <Suspense> (lee cookies).
 */
export async function RoleGate({ surface, path, children }: { surface: Surface; path: string; children: ReactNode }) {
  const ctx = await requireContext(path);
  return <Frame ctx={ctx} shell={false}>{gated(ctx, surface, children)}</Frame>;
}
