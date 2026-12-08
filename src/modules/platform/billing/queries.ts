import "server-only";

import { createClient } from "@/lib/supabase/server";
import { CORE_MODULES, MODULE_LABELS, type ModuleCode } from "@/modules/platform/entitlements";

export type PlanInfo = {
  code: string; name: string; priceGs: number; maxBranches: number | null; maxStaff: number | null;
  /** Funciones del plan además del core (de la tabla plan_modules). */
  extras: { code: ModuleCode; label: string }[];
};

type PlanRows = {
  plans: { code: string; name: string; price_gs: number }[];
  limits: { plan_code: string; key: string; value: number | null }[];
  modules: { plan_code: string; module_code: string }[];
};

/** Arma la info de cada plan desde las tres tablas (misma regla en /planes, la portada y el panel). */
export function toPlanInfo({ plans, limits, modules }: PlanRows): PlanInfo[] {
  const lim = (code: string, key: string) => limits.find((l) => l.plan_code === code && l.key === key)?.value ?? null;
  return plans.map((p) => ({
    code: p.code, name: p.name === "Inicial Walk-in" ? "Inicial" : p.name,
    priceGs: p.price_gs, maxBranches: lim(p.code, "max_branches"), maxStaff: lim(p.code, "max_staff"),
    extras: modules
      .filter((m) => m.plan_code === p.code && !CORE_MODULES.includes(m.module_code as ModuleCode) && m.module_code in MODULE_LABELS)
      .map((m) => ({ code: m.module_code as ModuleCode, label: MODULE_LABELS[m.module_code as ModuleCode] })),
  }));
}

/** Planes activos con límites y funciones (lectura pública). La fuente es la base, no el código. */
export async function getPlans(): Promise<PlanInfo[]> {
  const supabase = await createClient();
  const [plans, limits, modules] = await Promise.all([
    supabase.from("plans").select("code, name, price_gs, sort").eq("active", true).order("sort"),
    supabase.from("plan_limits").select("plan_code, key, value"),
    supabase.from("plan_modules").select("plan_code, module_code"),
  ]);
  for (const r of [plans, limits, modules]) if (r.error) throw r.error;
  return toPlanInfo({ plans: plans.data ?? [], limits: limits.data ?? [], modules: modules.data ?? [] });
}
