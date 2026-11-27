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

  const banner = daysLeft !== null || expired ? <TrialBanner daysLeft={daysLeft ?? 0} expired={expired} /> : null;
  const content = allowed ? (
    children
  ) : (
    <main className="flex flex-1 items-center justify-center p-6">
      <ForbiddenState className="max-w-md" />
    </main>
  );

  if (surface === "dashboard" && allowed) {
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
