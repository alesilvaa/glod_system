"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Contact, FileText, ListOrdered, Receipt, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { isNavActive } from "./nav-config";
import { useNavCounts } from "./nav-counts";

const TABS = [
  { href: "/mostrador", label: "Fila", icon: ListOrdered, also: ["/mostrador/historial"] },
  { href: "/mostrador/cobro", label: "Cobro", icon: Receipt },
  { href: "/mostrador/caja", label: "Caja", icon: Wallet },
  { href: "/mostrador/clientes", label: "Clientes", icon: Contact },
  { href: "/mostrador/ventas", label: "Ventas", icon: FileText },
] as const;

/**
 * Pestañas del mostrador para el cajero (pantalla completa en la tablet). El dueño y el encargado
 * usan el menú lateral, que tiene lo mismo. Muestra cuántos esperan, cuántos falta cobrar y la caja.
 */
export function CounterNav({ branchId, cashOpen: initialCashOpen }: { branchId: string; cashOpen: boolean }) {
  const pathname = usePathname();
  const counts = useNavCounts(branchId).data;
  const cashOpen = counts?.cash_open ?? initialCashOpen;
  const badge = (href: string) => {
    const n = href === "/mostrador" ? counts?.waiting : href === "/mostrador/cobro" ? counts?.to_charge : 0;
    if (!n) return null;
    const label = href === "/mostrador" ? `${n} en espera` : `${n} por cobrar`;
    return (
      <span aria-label={label} title={label}
        className={cn("num flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-label-sm",
          href === "/mostrador/cobro" ? "bg-danger text-white" : "bg-primary text-primary-foreground")}>{n}</span>
    );
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-app-border px-3 py-1.5 sm:px-4 lg:px-6">
      <nav aria-label="Mostrador" className="flex gap-1 rounded-xl border border-app-border bg-app-bg-elevated p-1">
        {TABS.map((tab) => {
          const { href, label, icon: Icon } = tab;
          const active = isNavActive(pathname, tab);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} aria-label={label}
              className={cn("flex h-11 items-center gap-2 rounded-lg px-3 text-body-md transition-[color,background-color,transform] duration-200 ease-[var(--ease-glod)] active:scale-[0.985] sm:px-4",
                active ? "bg-surface font-medium text-primary shadow-xs" : "text-on-app-bg hover:bg-app-border/80")}>
              <Icon className="size-4" strokeWidth={1.75} />
              {/* En celular entran 5 pestañas: solo el ícono, salvo la activa */}
              <span className={active ? "" : "hidden md:inline"}>{label}</span>
              {badge(href)}
            </Link>
          );
        })}
      </nav>
      <Link href="/mostrador/caja"
        className={cn("flex h-11 items-center justify-center gap-2 rounded-full px-3 text-label-sm whitespace-nowrap",
          cashOpen ? "bg-success-bg text-on-success-bg" : "bg-neutral-bg text-on-neutral-bg")}>
        <span aria-hidden className={cn("size-2 rounded-full", cashOpen ? "bg-success" : "bg-neutral-status")} />
        {cashOpen ? "Caja abierta" : "Caja cerrada"}
      </Link>
    </div>
  );
}
