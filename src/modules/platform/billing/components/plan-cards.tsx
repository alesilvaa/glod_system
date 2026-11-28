import type { ReactNode } from "react";
import { Check, Minus } from "lucide-react";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { CORE_MODULES, MODULE_LABELS, type ModuleCode } from "@/modules/platform/entitlements";
import type { PlanInfo } from "../queries";

const TAGLINE: Record<string, string> = {
  starter: "Ordená la fila y la caja de tu local.",
  pro: "Controlá stock, comisiones y metas de tu equipo.",
  multi: "Para cadenas con varios locales.",
};

/** Tarjetas de planes (6.2 / 6.7). Lo incluido sale de la base (plan_modules). */
export function PlanCards({ plans, currentCode, action }: {
  plans: PlanInfo[];
  currentCode?: string | null;
  action?: (plan: PlanInfo) => ReactNode;
}) {
  // Todas las funciones extra que existen en algún plan, en orden.
  const allExtras = [...new Map(plans.flatMap((p) => p.extras).map((e) => [e.code, e])).values()];
  const core = CORE_MODULES.map((c) => MODULE_LABELS[c as ModuleCode]);
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {plans.map((p) => {
        const current = p.code === currentCode;
        const has = new Set(p.extras.map((e) => e.code));
        return (
          <article key={p.code} aria-label={`Plan ${p.name}`}
            className={cn("flex flex-col gap-4 rounded-2xl bg-surface p-6 text-text-main", (current || p.code === "pro") && "ring-2 ring-primary")}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-headline-md uppercase">{p.name}</h3>
              {current ? <span className="rounded-full bg-success-bg px-3 py-1 text-label-sm text-on-success-bg">Tu plan</span>
                : p.code === "pro" ? <span className="rounded-full bg-info-bg px-3 py-1 text-label-sm text-on-info-bg">Más elegido</span> : null}
            </div>
            <p className="text-body-md text-text-muted">{TAGLINE[p.code] ?? ""}</p>
            <p><span className="num text-display-kpi text-primary">{formatGs(p.priceGs)}</span> <span className="text-label-lg text-text-muted">/ mes</span></p>
            <p className="rounded-xl bg-surface-tint px-4 py-3 text-body-md">
              <strong>{p.maxBranches === null ? "Sucursales ilimitadas" : `${p.maxBranches} ${p.maxBranches === 1 ? "sucursal" : "sucursales"}`}</strong>
              {" · "}
              <strong>{p.maxStaff === null ? "barberos ilimitados" : `hasta ${p.maxStaff} barberos`}</strong>
            </p>
            <ul className="flex flex-col gap-2 text-body-md">
              {core.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" /> {f}</li>)}
              {allExtras.map((e) => (
                <li key={e.code} className={cn("flex gap-2", !has.has(e.code) && "text-text-muted line-through decoration-1")}>
                  {has.has(e.code) ? <Check className="mt-0.5 size-4 shrink-0 text-success" /> : <Minus className="mt-0.5 size-4 shrink-0" />}
                  <span>{e.label}{!has.has(e.code) ? <span className="sr-only"> (no incluido)</span> : null}</span>
                </li>
              ))}
            </ul>
            {action ? <div className="mt-auto pt-2">{action(p)}</div> : null}
          </article>
        );
      })}
    </div>
  );
}
