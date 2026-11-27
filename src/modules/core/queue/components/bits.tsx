"use client";

import type { ReactNode } from "react";
import { Check, Clock } from "lucide-react";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { QueueStaff, ServiceOption } from "../types";

export function Ticket({ no, size = "lg", className }: { no: number; size?: "lg" | "md"; className?: string }) {
  return (
    <span className={cn(
      "num shrink-0 rounded-xl bg-surface-tint text-center font-bold text-primary",
      size === "lg" ? "min-w-24 px-3 py-1 text-display-ticket-mobile lg:text-display-ticket" : "min-w-16 px-2 text-headline-lg",
      className,
    )}>
      #{no}
    </span>
  );
}

const STATUS: Record<QueueStaff["status"] | "called", { label: string; className: string }> = {
  available: { label: "Disponible", className: "bg-success-bg text-on-success-bg" },
  busy: { label: "Atendiendo", className: "bg-info-bg text-on-info-bg" },
  called: { label: "Llamando", className: "bg-info-bg text-on-info-bg" },
  break: { label: "En descanso", className: "bg-neutral-bg text-on-neutral-bg" },
  off: { label: "Fuera de turno", className: "bg-neutral-bg text-on-neutral-bg" },
};

export function StaffStatusBadge({ status }: { status: QueueStaff["status"] | "called" }) {
  const s = STATUS[status];
  return <span className={cn("rounded-full px-3 py-1 text-label-sm whitespace-nowrap", s.className)}>{s.label}</span>;
}

export function WaitChip({ minutes, long = 20 }: { minutes: number; long?: number }) {
  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded-full px-3 py-1 text-label-lg tabular-nums whitespace-nowrap",
      minutes >= long ? "bg-danger-bg text-on-danger-bg" : "bg-neutral-bg text-on-neutral-bg",
    )}>
      <Clock className="size-4" strokeWidth={1.75} /> {minutes} min
    </span>
  );
}

export function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("rounded-full bg-surface-tint px-3 py-1 text-label-sm text-primary", className)}>{children}</span>;
}

/** Selección de servicios realizados (toques grandes). */
export function ServicePicker({ services, selected, onToggle }: {
  services: ServiceOption[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div role="group" aria-label="Servicios realizados" className="flex flex-wrap gap-2">
      {services.map((s) => {
        const on = selected.includes(s.id);
        return (
          <button key={s.id} type="button" aria-pressed={on} onClick={() => onToggle(s.id)}
            className={cn(
              "flex min-h-12 items-center gap-2 rounded-full border px-4 text-label-lg transition-colors duration-100",
              on ? "border-primary bg-primary text-primary-foreground" : "border-border-subtle bg-surface-tint text-text-main",
            )}>
            {on ? <Check className="size-4" /> : null}
            {s.name} · {formatGs(s.priceGs)}
          </button>
        );
      })}
    </div>
  );
}

export function staffName(staff: QueueStaff[], id: string | null) {
  return staff.find((s) => s.id === id)?.display_name ?? "";
}
