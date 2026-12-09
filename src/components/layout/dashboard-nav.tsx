"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Contact, FileText, LayoutGrid, ListOrdered, LogOut, Menu, Package, Percent, Receipt, Scissors, Settings, Sparkles, Store, Target,
  UserCog, UserRound, UsersRound, Wallet, type LucideIcon,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { signOut } from "@/modules/core/tenants/actions";
import { isNavActive, MOBILE_PRIMARY, type NavGroup, type NavIcon, type NavItem } from "./nav-config";
import { useNavCounts, type NavCounts } from "./nav-counts";
import { navClick, useNavPending } from "./nav-pending";

const ICONS: Record<NavIcon, LucideIcon> = { Contact, FileText, LayoutGrid, ListOrdered, Package, Percent, Receipt, Scissors, Settings, Sparkles, Target, UserCog, UsersRound, Wallet };

/** Indicador en vivo: número (en espera / por cobrar) o estado de la caja. Siempre con texto, no solo color. */
function Indicator({ item, counts, compact = false }: { item: NavItem; counts: NavCounts | undefined; compact?: boolean }) {
  if (!item.indicator || !counts) return null;
  if (item.indicator === "cash") {
    if (compact) return null;
    return (
      <span className={cn("relative ml-auto flex items-center gap-1.5 text-label-sm", counts.cash_open ? "text-on-app-bg" : "text-on-blue-muted")}>
        <span aria-hidden className={cn("size-2 rounded-full", counts.cash_open ? "bg-success" : "bg-neutral-status")} />
        {counts.cash_open ? "abierta" : "cerrada"}
      </span>
    );
  }
  const n = item.indicator === "waiting" ? counts.waiting : counts.to_charge;
  if (n === 0) return null;
  const label = item.indicator === "waiting" ? `${n} en espera` : `${n} por cobrar`;
  return (
    <span aria-label={label} title={label}
      className={cn("num flex min-w-6 items-center justify-center rounded-full px-1.5 text-label-sm",
        compact ? "absolute -top-1 left-1/2 ml-2 h-5" : "relative ml-auto h-6",
        item.indicator === "to_charge" ? "bg-danger text-white" : "bg-surface text-primary")}>
      {n}
    </span>
  );
}

function ItemLink({ item, pathname, counts, onNavigate }: { item: NavItem; pathname: string; counts: NavCounts | undefined; onNavigate?: () => void }) {
  const Icon = ICONS[item.icon];
  const { pendingHref, start } = useNavPending();
  // Al tocar, el ítem se marca activo en el acto (no espera a que llegue la pantalla).
  const active = pendingHref ? pendingHref === item.href : isNavActive(pathname, item);
  return (
    <Link href={item.href} onClick={navClick(start, pathname, item.href, onNavigate)} aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex h-11 items-center gap-3 rounded-xl px-3 text-body-md transition-[color,background-color,transform] duration-200 ease-[var(--ease-glod)] active:scale-[0.985]",
        active ? "bg-surface font-medium text-primary shadow-xs" : "text-on-app-bg hover:bg-app-border/80",
      )}>
      <Icon className="relative size-5 shrink-0" strokeWidth={1.75} />
      <span className="relative truncate">{item.label}</span>
      <Indicator item={item} counts={counts} />
    </Link>
  );
}

function Groups({ groups, pathname, counts, onNavigate }: { groups: NavGroup[]; pathname: string; counts: NavCounts | undefined; onNavigate?: () => void }) {
  return (
    <>
      {groups.map((g, i) => (
        <div key={g.label ?? i} role="group" aria-label={g.label ?? "Inicio"} className="flex flex-col gap-0.5">
          {g.label ? <p className="px-3 pt-3 pb-1 text-label-sm uppercase tracking-wider text-on-blue-muted">{g.label}</p> : null}
          {g.items.map((item) => <ItemLink key={item.href} item={item} pathname={pathname} counts={counts} onNavigate={onNavigate} />)}
        </div>
      ))}
    </>
  );
}

/** Menú lateral (escritorio), agrupado por tarea y con indicadores en vivo. */
export function SidebarNav({ groups, branchId }: { groups: NavGroup[]; branchId: string }) {
  const pathname = usePathname();
  const counts = useNavCounts(branchId).data;
  return (
    <nav aria-label="Panel" className="flex min-h-0 flex-col gap-1 overflow-y-auto">
      <Groups groups={groups} pathname={pathname} counts={counts} />
    </nav>
  );
}

/** Barra inferior (celular): lo del día + "Más" con todo el menú. */
export function BottomNav({ groups, branchId, primaryHrefs = MOBILE_PRIMARY }: { groups: NavGroup[]; branchId: string; primaryHrefs?: readonly string[] }) {
  const pathname = usePathname();
  const counts = useNavCounts(branchId).data;
  const { pendingHref, start } = useNavPending();
  const [more, setMore] = useState(false);
  const all = groups.flatMap((g) => g.items);
  const primary = primaryHrefs.map((h) => all.find((i) => i.href === h)).filter((i): i is NavItem => Boolean(i));
  const moreActive = pendingHref ? !primary.some((i) => i.href === pendingHref) : !primary.some((i) => isNavActive(pathname, i));
  const tab = "relative flex h-16 flex-col items-center justify-center gap-1 text-label-sm";

  return (
    <>
      <nav aria-label="Panel" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-app-border bg-app-bg-elevated pb-[env(safe-area-inset-bottom)] lg:hidden">
        {primary.map((item) => {
          const Icon = ICONS[item.icon];
          const active = pendingHref ? pendingHref === item.href : isNavActive(pathname, item);
          return (
            <Link key={item.href} href={item.href} onClick={navClick(start, pathname, item.href)} aria-current={active ? "page" : undefined}
              className={cn(tab, active ? "text-on-app-bg" : "text-on-blue-muted")}>
              <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} />
              {item.label}
              <Indicator item={item} counts={counts} compact />
            </Link>
          );
        })}
        <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" aria-current={moreActive ? "page" : undefined}
          className={cn(tab, moreActive ? "text-on-app-bg" : "text-on-blue-muted")}>
          <Menu className="size-5" strokeWidth={moreActive ? 2.25 : 1.75} /> Más
        </button>
      </nav>

      <Sheet open={more} onOpenChange={setMore}>
        <SheetContent side="bottom" className="max-h-[88dvh] gap-0 overflow-y-auto rounded-t-2xl border-app-border bg-app-bg-elevated p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-on-app-bg">
          <SheetTitle className="px-3 pt-1 pb-2 font-display text-headline-md text-on-app-bg uppercase">Menú</SheetTitle>
          <nav aria-label="Menú completo" className="flex flex-col gap-1">
            <Groups groups={groups} pathname={pathname} counts={counts} onNavigate={() => setMore(false)} />
          </nav>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-app-border pt-4">
            <Link href="/cuenta" onClick={() => setMore(false)} className="flex h-14 flex-col items-center justify-center gap-1 rounded-xl text-label-sm hover:bg-app-border/80">
              <UserRound className="size-5" strokeWidth={1.75} /> Mi cuenta
            </Link>
            <Link href="/elegir-sucursal" onClick={() => setMore(false)} className="flex h-14 flex-col items-center justify-center gap-1 rounded-xl text-label-sm hover:bg-app-border/80">
              <Store className="size-5" strokeWidth={1.75} /> Sucursal
            </Link>
            <form action={signOut}>
              <button type="submit" className="flex h-14 w-full flex-col items-center justify-center gap-1 rounded-xl text-label-sm hover:bg-app-border/80">
                <LogOut className="size-5" strokeWidth={1.75} /> Salir
              </button>
            </form>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
