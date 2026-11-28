import type { ReactNode } from "react";
import Link from "next/link";
import { LogOut, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/modules/core/tenants/actions";
import { ROLE_LABELS } from "@/modules/core/tenants";
import { can } from "@/modules/platform/entitlements";
import type { AppContext } from "@/modules/core/tenants/context";
import { AppHeader } from "./app-header";
import { BottomNav, SidebarNav, type NavItem } from "./dashboard-nav";
import { GlodMark } from "./glod-mark";

function navFor(ctx: AppContext): NavItem[] {
  const items: NavItem[] = [
    { href: "/panel", label: "Resumen", icon: "LayoutGrid" },
    { href: "/panel/catalogo", label: "Catálogo", icon: "Scissors" },
    { href: "/panel/metas", label: "Metas", icon: "Target" },
    { href: "/mostrador", label: "Fila", icon: "ListOrdered" },
  ];
  if (ctx.settings.commissionMode !== "none" && can(ctx.entitlements, "module:commissions")) {
    items.push({ href: "/panel/comisiones", label: "Comisiones", icon: "Percent" });
  }
  if (ctx.role === "owner") {
    items.push(
      { href: "/panel/plan", label: "Mi plan", icon: "Sparkles" },
      { href: "/panel/usuarios", label: "Usuarios", icon: "Users" },
      { href: "/panel/configuracion", label: "Configuración", icon: "Settings" },
    );
  }
  return items;
}

/** Marco del panel del dueño: menú lateral en escritorio, barra inferior en celular. */
export function DashboardShell({ ctx, banner, children }: { ctx: AppContext; banner?: ReactNode; children: ReactNode }) {
  const items = navFor(ctx);
  return (
    <div className="flex min-h-dvh flex-1 bg-app-bg">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-8 border-r border-app-border bg-app-bg-elevated p-4 lg:flex">
        <div className="px-2 pt-2">
          <GlodMark subtitle={`${ctx.org.name} · ${ctx.branch.name} · ${ROLE_LABELS[ctx.role]}`} />
        </div>
        <SidebarNav items={items} />
        <div className="mt-auto flex flex-col gap-2 rounded-2xl border border-app-border p-4 text-label-sm">
          <Link href="/cuenta" className="truncate text-on-blue-muted underline-offset-4 hover:underline">{ctx.user.name ?? ctx.user.email}</Link>
          <Link href="/cuenta" className="text-label-sm text-on-app-bg">Mi cuenta →</Link>
          <div className="mt-2 flex gap-2">
            <Link
              href="/elegir-sucursal"
              aria-label="Cambiar sucursal"
              className="flex size-10 items-center justify-center rounded-lg hover:bg-app-border"
            >
              <Store className="size-5" strokeWidth={1.75} />
            </Link>
            <form action={signOut}>
              <Button type="submit" variant="ghost" aria-label="Salir"
                className="size-10 text-on-app-bg hover:bg-app-border hover:text-on-app-bg">
                <LogOut className="size-5" strokeWidth={1.75} />
              </Button>
            </form>
          </div>
        </div>
      </aside>
      {/* --bottom-nav-h: alto de la barra inferior (celular); los botones fijos abajo se apoyan encima. */}
      <div className="flex min-w-0 flex-1 flex-col pb-16 [--bottom-nav-h:4rem] lg:pb-0 lg:[--bottom-nav-h:0px]">
        <div className="lg:hidden">
          <AppHeader ctx={ctx} />
        </div>
        {banner}
        {children}
      </div>
      <BottomNav items={items} />
    </div>
  );
}
