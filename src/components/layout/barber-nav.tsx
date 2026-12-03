"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ListOrdered, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/mi-fila", label: "Fila", icon: ListOrdered },
  { href: "/mi-fila/dia", label: "Mi día", icon: Sun },
] as const;

export function BarberNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Barbero" className="flex gap-1 border-b border-app-border px-4 py-2">
      {TABS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={cn("flex h-10 flex-1 items-center justify-center gap-2 rounded-lg text-body-md transition-[color,background-color,transform] duration-200 ease-[var(--ease-glod)] active:scale-[0.985]",
              active ? "bg-surface font-medium text-primary shadow-xs" : "text-on-app-bg hover:bg-app-bg-elevated")}>
            <Icon className="size-4" strokeWidth={1.75} /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
