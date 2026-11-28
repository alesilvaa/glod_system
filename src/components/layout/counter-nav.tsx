"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ListOrdered, Receipt, Tv, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/mostrador", label: "Fila", icon: ListOrdered },
  { href: "/mostrador/cobro", label: "Cobro", icon: Receipt },
  { href: "/mostrador/caja", label: "Caja", icon: Wallet },
] as const;

/** Pestañas del mostrador + estado de la caja (1.1 / 1.2 / 1.5). */
export function CounterNav({ cashOpen, tvHref }: { cashOpen: boolean; tvHref: string | null }) {
  const pathname = usePathname();
  return (
    <div className="flex items-center justify-between gap-3 border-b border-app-border px-4 py-2 lg:px-6">
      <nav aria-label="Mostrador" className="flex gap-1 rounded-xl border border-app-border bg-app-bg-elevated p-1">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/mostrador" ? pathname === href : pathname.startsWith(href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}
              className={cn("flex h-10 items-center gap-2 rounded-lg px-4 text-body-md",
                active ? "bg-surface text-primary" : "text-on-app-bg hover:bg-app-border")}>
              <Icon className="size-4" strokeWidth={1.75} /> {label}
            </Link>
          );
        })}
      </nav>
      <div className="flex items-center gap-2">
        {tvHref ? (
          <a href={tvHref} target="_blank" rel="noopener noreferrer"
            className="flex h-10 items-center gap-2 rounded-xl border border-app-border px-3 text-label-lg hover:bg-app-bg-elevated">
            <Tv className="size-4" strokeWidth={1.75} /> Pantalla TV
          </a>
        ) : null}
        <Link href="/mostrador/caja"
          className={cn("flex items-center gap-2 rounded-full px-3 py-1 text-label-sm",
            cashOpen ? "bg-success-bg text-on-success-bg" : "bg-neutral-bg text-on-neutral-bg")}>
          <span aria-hidden className={cn("size-2 rounded-full", cashOpen ? "bg-success" : "bg-neutral-status")} />
          {cashOpen ? "Caja abierta" : "Caja cerrada"}
        </Link>
      </div>
    </div>
  );
}
