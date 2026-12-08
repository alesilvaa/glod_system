import Link from "next/link";
import { LogOut, Store, UserRound } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { signOut } from "@/modules/core/tenants/actions";
import { ROLE_LABELS } from "@/modules/core/tenants";
import type { AppContext } from "@/modules/core/tenants/context";
import { GlodMark } from "./glod-mark";

export function AppHeader({ ctx }: { ctx: AppContext }) {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-app-border bg-app-bg-elevated px-4 py-2">
      <GlodMark subtitle={`${ctx.org.name} · ${ctx.branch.name} · ${ROLE_LABELS[ctx.role]}`} />
      <div className="flex items-center gap-2">
        {/* Con una sola sucursal no hay nada que cambiar (menos botones, menos toques sin querer). */}
        {ctx.branches.length > 1 ? (
          <Link
            href="/elegir-sucursal"
            aria-label="Cambiar sucursal"
            className={cn(buttonVariants({ variant: "ghost", size: "touch" }), "text-on-app-bg hover:bg-app-border hover:text-on-app-bg")}
          >
            <Store strokeWidth={1.75} />
            <span className="hidden lg:inline">Cambiar sucursal</span>
          </Link>
        ) : null}
        <Link href="/cuenta" aria-label="Mi cuenta"
          className={cn(buttonVariants({ variant: "ghost", size: "touch" }), "text-on-app-bg hover:bg-app-border hover:text-on-app-bg")}>
          <UserRound strokeWidth={1.75} />
          <span className="hidden lg:inline">Mi cuenta</span>
        </Link>
        <form action={signOut}>
          <Button
            type="submit"
            aria-label="Salir"
            variant="ghost"
            size="touch"
            className="text-on-app-bg hover:bg-app-border hover:text-on-app-bg"
          >
            <LogOut strokeWidth={1.75} />
            <span className="hidden sm:inline">Salir</span>
          </Button>
        </form>
      </div>
    </header>
  );
}
