import { Check, CircleDashed, Moon, Sparkles, TrendingDown, TrendingUp, TriangleAlert, type LucideIcon } from "lucide-react";
import { formatRelative } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Usage } from "./schema";
import { HEALTH_LABEL, STEPS, type Health } from "./tasks";

const HEALTH: Record<Health, { icon: LucideIcon; cls: string }> = {
  good: { icon: TrendingUp, cls: "bg-success-bg text-on-success-bg" },
  risk: { icon: TrendingDown, cls: "bg-danger-bg text-on-danger-bg" },
  idle: { icon: Moon, cls: "bg-danger-bg text-on-danger-bg" },
  never: { icon: TriangleAlert, cls: "bg-danger-bg text-on-danger-bg" },
  new: { icon: Sparkles, cls: "bg-info-bg text-on-info-bg" },
};

export function HealthBadge({ value }: { value: Health }) {
  const { icon: Icon, cls } = HEALTH[value];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-label-sm whitespace-nowrap", cls)}>
      <Icon aria-hidden className="size-4" strokeWidth={1.75} /> {HEALTH_LABEL[value]}
    </span>
  );
}

/** "Última actividad hace 2 h · 40 turnos en 7 días (antes 38)" */
export function usageText(u: Usage): string {
  if (!u.last_activity_at) return "Todavía sin actividad";
  return `Última actividad ${formatRelative(u.last_activity_at)} · ${u.visits_7d} ${u.visits_7d === 1 ? "turno" : "turnos"} en 7 días (antes ${u.visits_prev_7d})`;
}

export function StepList({ steps }: { steps: Usage["steps"] }) {
  return (
    <ul aria-label="Primeros pasos" className="flex flex-col gap-2">
      {STEPS.map(({ key, label }) => (
        <li key={key} className={cn("flex items-center gap-2 text-body-md", !steps[key] && "text-text-muted")}>
          {steps[key] ? <Check aria-hidden className="size-5 shrink-0 text-success" /> : <CircleDashed aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />}
          {label}<span className="sr-only">{steps[key] ? ": hecho" : ": pendiente"}</span>
        </li>
      ))}
    </ul>
  );
}

/** Barra horizontal con su valor escrito al lado (se lee igual sin la barra). */
export function BarRow({ label, value, share }: { label: string; value: string; share: number }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1">
      <span className="text-body-md">{label}</span>
      <span className="num text-headline-sm">{value}</span>
      <span aria-hidden className="col-span-2 h-2 overflow-hidden rounded-r-[4px] bg-neutral-bg">
        <span className="block h-full rounded-r-[4px] bg-primary" style={{ width: `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%` }} />
      </span>
    </li>
  );
}
