import "server-only";

import { createClient } from "@/lib/supabase/server";

export type PlanInfo = { code: string; name: string; priceGs: number; maxBranches: number | null; maxStaff: number | null };

/** Planes activos con sus límites (lectura pública). */
export async function getPlans(): Promise<PlanInfo[]> {
  const supabase = await createClient();
  const [{ data: plans, error: pErr }, { data: limits, error: lErr }] = await Promise.all([
    supabase.from("plans").select("code, name, price_gs, sort").eq("active", true).order("sort"),
    supabase.from("plan_limits").select("plan_code, key, value"),
  ]);
  if (pErr) throw pErr;
  if (lErr) throw lErr;
  const lim = (code: string, key: string) => limits?.find((l) => l.plan_code === code && l.key === key)?.value ?? null;
  return (plans ?? []).map((p) => ({
    code: p.code, name: p.name, priceGs: p.price_gs, maxBranches: lim(p.code, "max_branches"), maxStaff: lim(p.code, "max_staff"),
  }));
}
