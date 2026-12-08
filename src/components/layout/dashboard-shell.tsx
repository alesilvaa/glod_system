import type { ReactNode } from "react";
import Link from "next/link";
import { LogOut, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/modules/core/tenants/actions";
import { ROLE_LABELS } from "@/modules/core/tenants";
import { can } from "@/modules/platform/entitlements";
import type { AppContext } from "@/modules/core/tenants/context";
import { AppHeader } from "./app-header";
import { BottomNav, SidebarNav } from "./dashboard-nav";
import { MOBILE_PRIMARY, MOBILE_PRIMARY_MANAGER, navGroups } from "./nav-config";
import { GlodMark } from "./glod-mark";
import { NavPendingContent, NavPendingProvider } from "./nav-pending";

/** Marco del panel del dueño: menú lateral en escritorio, barra inferior en celular. */
export function DashboardShell({ ctx, banner, children }: { ctx: AppContext; banner?: ReactNode; children: ReactNode }) {
  const groups = navGroups({
    role: ctx.role,
    commissions: ctx.settings.commissionMode !== "none" && can(ctx.entitlements, "module:commissions"),
  });
  return (
    <NavPendingProvider>
      <div className="flex min-h-dvh flex-1 bg-app-bg">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-3 border-r border-app-border bg-app-bg-elevated p-3 lg:flex">
          <div className="px-2 pt-2">
            <GlodMark subtitle={`${ctx.org.name} · ${ctx.branch.name} · ${ROLE_LABELS[ctx.role]}`} />
          </div>
          <SidebarNav groups={groups} branchId={ctx.branch.id} />
          <div className="mt-auto flex items-center gap-1 rounded-xl border border-app-border p-1.5 text-label-sm">
            <Link href="/cuenta" className="flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-lg px-2 hover:bg-app-border">
              <span className="truncate text-on-app-bg">{ctx.user.name ?? ctx.user.email}</span>
              <span className="text-on-blue-muted">Mi cuenta</span>
            </Link>
            <Link href="/elegir-sucursal" aria-label="Cambiar sucursal" title="Cambiar sucursal"
              className="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-app-border">
              <Store className="size-5" strokeWidth={1.75} />
            </Link>
            <form action={signOut}>
              <Button type="submit" variant="ghost" aria-label="Salir" title="Salir"
                className="size-11 text-on-app-bg hover:bg-app-border hover:text-on-app-bg">
                <LogOut className="size-5" strokeWidth={1.75} />
              </Button>
            </form>
          </div>
        </aside>
        {/* --bottom-nav-h: alto de la barra inferior (celular); los botones fijos abajo se apoyan encima. */}
        <div className="flex min-w-0 flex-1 flex-col pb-16 [--bottom-nav-h:4rem] lg:pb-0 lg:[--bottom-nav-h:0px]">
          <div className="lg:hidden">
            <AppHeader ctx={ctx} />
          </div>
          {banner}
          <NavPendingContent>{children}</NavPendingContent>
        </div>
        <BottomNav groups={groups} branchId={ctx.branch.id} primaryHrefs={ctx.role === "owner" ? MOBILE_PRIMARY : MOBILE_PRIMARY_MANAGER} />
      </div>
    </NavPendingProvider>
  );
}
