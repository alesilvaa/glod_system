import "server-only";

import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";
import { toPlanInfo, type PlanInfo } from "./queries";

/**
 * Planes para las páginas públicas (portada y /planes). Sin sesión ni cookies: se guarda en caché
 * y la página sale armada desde el servidor. Misma fuente y misma regla que getPlans().
 */
export async function getPublicPlans(): Promise<PlanInfo[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("plans");
  const env = publicEnv();
  const supabase = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const [plans, limits, modules] = await Promise.all([
    supabase.from("plans").select("code, name, price_gs, sort").eq("active", true).order("sort"),
    supabase.from("plan_limits").select("plan_code, key, value"),
    supabase.from("plan_modules").select("plan_code, module_code"),
  ]);
  for (const r of [plans, limits, modules]) if (r.error) throw r.error;
  return toPlanInfo({ plans: plans.data ?? [], limits: limits.data ?? [], modules: modules.data ?? [] });
}
