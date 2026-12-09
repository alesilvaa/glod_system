import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const TRIAL_HREF = "/empezar";

/** Botón principal: franjas del poste en hover y se hunde un poco al tocarlo. */
export function Cta({ href = TRIAL_HREF, children, variant = "primary", size, className }: {
  href?: string; children: ReactNode; variant?: "primary" | "ghost" | "ghost-light"; size?: "sm"; className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn("gl-btn", variant === "ghost" && "ghost", variant === "ghost-light" && "ghost on-light", size, className)}
    >
      {children}
    </Link>
  );
}

/** «#01 El problema» */
export function SectionTag({ n, children }: { n: string; children: ReactNode }) {
  return <p className="gl-tag d"><b>#{n}</b>{children}</p>;
}
