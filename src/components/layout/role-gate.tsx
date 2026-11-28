import type { ReactNode } from "react";
import { ForbiddenState, TrialBanner } from "@/components/states/states";
import { requireContext } from "@/modules/core/tenants/context";
import { SURFACE_ROLES, type Surface } from "@/modules/core/tenants";
import { trialDaysLeft } from "@/modules/platform/entitlements/server";
import { AppHeader } from "./app-header";
import { DashboardShell } from "./dashboard-shell";

/**
 * Exige sesión + sucursal elegida + rol permitido para la superficie.
 * Solo decide qué mostrar: los permisos reales los aplica la base (RLS/RPC).
 * Va siempre dentro de <Suspense> (lee cookies).
 */
export async function RoleGate({ surface, path, children }: { surface: Surface; path: string; children: ReactNode }) {
  const ctx = await requireContext(path);
  const allowed = (SURFACE_ROLES[surface] as readonly string[]).includes(ctx.role);
  const daysLeft = trialDaysLeft(ctx.entitlements);
  const expired = ctx.entitlements.status === "expired";

  const banner = daysLeft !== null || expired || ctx.entitlements.status === "canceled"
    ? <TrialBanner daysLeft={daysLeft ?? 0} expired={expired || ctx.entitlements.status === "canceled"} />
    : null;
  // Cuenta cancelada: el dueño entra en solo lectura (para ver "Mi plan" y reactivar); el resto no.
  const canceled = ctx.entitlements.status === "canceled" && ctx.role !== "owner";
  const content = canceled ? (
    <main className="flex flex-1 items-center justify-center p-6">
      <ForbiddenState className="max-w-md" title="La cuenta de este negocio está cancelada"
        description={ctx.role === "owner" ? "Tus datos están guardados. Elegí un plan en «Mi plan» para volver a usar Glød." : "Pedile al dueño que reactive la cuenta."} />
    </main>
  ) : allowed ? (
    children
  ) : (
    <main className="flex flex-1 items-center justify-center p-6">
      <ForbiddenState className="max-w-md" />
    </main>
  );

  // Dueño y encargado ven todo dentro del panel (menú lateral), también el mostrador.
  // El cajero y el barbero usan sus superficies a pantalla completa (tablet / celular).
  const managerView = ctx.role === "owner" || ctx.role === "manager";
  if ((surface === "dashboard" && (allowed || canceled)) || (surface === "counter" && managerView)) {
    return (
      <DashboardShell ctx={ctx} banner={banner}>
        {content}
      </DashboardShell>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-app-bg">
      <AppHeader ctx={ctx} />
      {banner}
      {content}
    </div>
  );
}
