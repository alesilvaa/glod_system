import Link from "next/link";
import { LogOut } from "lucide-react";
import { GlodMark } from "@/components/layout/glod-mark";
import { Button } from "@/components/ui/button";
import { signOut } from "@/modules/core/tenants/actions";
import { BackofficeNav } from "./backoffice-nav";

export const instant = false;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-app-bg">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-app-border bg-app-bg-elevated px-4 py-3">
        <Link href="/backoffice" aria-label="Ir al inicio"><GlodMark subtitle="Backoffice interno" /></Link>
        <div className="order-last w-full sm:order-none sm:w-auto"><BackofficeNav /></div>
        <form action={signOut}>
          <Button type="submit" variant="ghost" size="touch" className="text-on-app-bg hover:bg-app-border hover:text-on-app-bg"><LogOut /> Salir</Button>
        </form>
      </header>
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 lg:p-8">{children}</main>
    </div>
  );
}
