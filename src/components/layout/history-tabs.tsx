"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/mostrador/historial", label: "Fila" },
  { href: "/mostrador/historial/ventas", label: "Ventas" },
  { href: "/mostrador/historial/cierres", label: "Cierres de caja" },
] as const;

/** Secciones del historial del mostrador. */
export function HistoryTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Historial" className="mx-auto flex w-full max-w-[1200px] gap-1 px-4 pt-4 lg:px-6">
      {TABS.map(({ href, label }) => {
        const active = pathname === href;
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={cn("flex h-12 items-center border-b-2 px-3 text-body-md sm:px-4",
              active ? "border-on-app-bg text-on-app-bg" : "border-transparent text-on-blue-muted hover:text-on-app-bg")}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
