"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { History, ListOrdered, Receipt, Tv, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/mostrador", label: "Fila", icon: ListOrdered },
  { href: "/mostrador/cobro", label: "Cobro", icon: Receipt },
  { href: "/mostrador/caja", label: "Caja", icon: Wallet },
  { href: "/mostrador/historial", label: "Historial", icon: History },
] as const;

/** Pestañas del mostrador + estado de la caja (1.1 / 1.2 / 1.5). */
export function CounterNav({ cashOpen, tvHref }: { cashOpen: boolean; tvHref: string | null }) {
  const pathname = usePathname();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-app-border px-3 py-2 sm:px-4 lg:px-6">
      <nav aria-label="Mostrador" className="flex gap-1 rounded-xl border border-app-border bg-app-bg-elevated p-1">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/mostrador" ? pathname === href : pathname.startsWith(href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} aria-label={label}
              className={cn("flex h-10 items-center gap-2 rounded-lg px-3 text-body-md transition-[color,background-color,transform] duration-200 ease-[var(--ease-glod)] active:scale-[0.985] sm:px-4",
                active ? "bg-surface font-medium text-primary shadow-xs" : "text-on-app-bg hover:bg-app-border/80")}>
              <Icon className="size-4" strokeWidth={1.75} />
              {/* En celular, solo el ícono salvo la pestaña activa */}
              <span className={active ? "" : "hidden sm:inline"}>{label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="flex items-center gap-2">
        {tvHref ? (
          <a href={tvHref} target="_blank" rel="noopener noreferrer" aria-label="Pantalla TV"
            className="flex h-10 min-w-10 items-center justify-center gap-2 rounded-xl border border-app-border px-2 text-label-lg hover:bg-app-bg-elevated sm:px-3">
            <Tv className="size-4" strokeWidth={1.75} /> <span className="hidden sm:inline">Pantalla TV</span>
          </a>
        ) : null}
        <Link href="/mostrador/caja"
          aria-label={cashOpen ? "Caja abierta" : "Caja cerrada"}
          className={cn("flex h-10 min-w-10 items-center justify-center gap-2 rounded-full px-3 text-label-sm whitespace-nowrap",
            cashOpen ? "bg-success-bg text-on-success-bg" : "bg-neutral-bg text-on-neutral-bg")}>
          <span aria-hidden className={cn("size-2 rounded-full", cashOpen ? "bg-success" : "bg-neutral-status")} />
          <span className="hidden sm:inline">{cashOpen ? "Caja abierta" : "Caja cerrada"}</span>
        </Link>
      </div>
    </div>
  );
}
