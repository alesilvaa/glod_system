"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [{ href: "/backoffice", label: "Inicio" }, { href: "/backoffice/negocios", label: "Negocios" }] as const;

export function BackofficeNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Backoffice" className="flex gap-1 rounded-xl border border-app-border p-1">
      {ITEMS.map(({ href, label }) => {
        const active = href === "/backoffice" ? pathname === href : pathname.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={cn("flex h-12 items-center rounded-lg px-4 text-body-md", active ? "bg-surface text-primary" : "text-on-app-bg hover:bg-app-border")}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
