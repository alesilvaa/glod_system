"use client";

import { Input } from "@/components/ui/input";
import { formatGs, parseGs } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Monto en guaraníes: muestra "50.000" y entrega un entero. */
export function MoneyInput({ id, value, onChange, invalid, className, autoFocus, ariaLabel }: {
  id: string;
  /** Cuando no hay <Label htmlFor> (p. ej. celdas de tabla). */
  ariaLabel?: string;
  className?: string;
  autoFocus?: boolean;
  value: number | null;
  onChange: (v: number | null) => void;
  invalid?: boolean;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-body-md text-text-muted">Gs.</span>
      <Input
        id={id}
        autoFocus={autoFocus}
        aria-label={ariaLabel}
        inputMode="numeric"
        autoComplete="off"
        aria-invalid={invalid || undefined}
        className={cn("h-12 rounded-xl bg-surface-tint px-4 pl-12 text-body-md tabular-nums", className)}
        value={value === null ? "" : formatGs(value).replace("Gs. ", "")}
        onChange={(e) => onChange(e.target.value.trim() === "" ? null : parseGs(e.target.value))}
      />
    </div>
  );
}

