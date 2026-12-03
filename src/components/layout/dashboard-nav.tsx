"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, ListOrdered, Percent, Scissors, Settings, Sparkles, Target, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS = { LayoutGrid, ListOrdered, Percent, Scissors, Settings, Sparkles, Target, Users } satisfies Record<string, LucideIcon>;

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS };

function isActive(pathname: string, href: string) {
  return href === "/panel" ? pathname === "/panel" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Menú lateral (escritorio). */
export function SidebarNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Panel" className="flex flex-col gap-1">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-12 items-center gap-3 rounded-xl px-4 text-body-md transition-[color,background-color,transform] duration-200 ease-[var(--ease-glod)] active:scale-[0.985]",
              active ? "bg-surface font-medium text-primary shadow-xs" : "text-on-app-bg hover:bg-app-border/80",
            )}
          >
            <Icon className="size-5" strokeWidth={1.75} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Barra inferior (celular): hasta 4 accesos. */
export function BottomNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Panel"
      className="fixed inset-x-0 bottom-0 z-40 grid border-t border-app-border bg-app-bg-elevated pb-[env(safe-area-inset-bottom)] lg:hidden"
      style={{ gridTemplateColumns: `repeat(${Math.min(items.length, 4)}, minmax(0, 1fr))` }}
    >
      {items.slice(0, 4).map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-16 flex-col items-center justify-center gap-1 text-label-sm",
              active ? "text-on-app-bg" : "text-on-blue-muted",
            )}
          >
            <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
