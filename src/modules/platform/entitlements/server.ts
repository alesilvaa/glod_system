import "server-only";

import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { LIMIT_KEYS, MODULE_CODES, type Entitlements } from ".";

const schema = z.object({
  status: z.enum(["trialing", "expired", "active", "canceled"]),
  plan_code: z.string().nullable(),
  trial_ends_at: z.string().nullable(),
  modules: z.array(z.string()),
  limits: z.record(z.string(), z.number().int().nullable()),
});

export type OrgEntitlements = Entitlements & { planCode: string | null; trialEndsAt: Date | null };

/** Entitlements del negocio, resueltos por la base (get_entitlements). */
export async function fetchEntitlements(
  supabase: SupabaseClient<Database>,
  orgId: string,
): Promise<OrgEntitlements> {
  const { data, error } = await supabase.rpc("get_entitlements", { _org: orgId });
  if (error) throw error;
  const raw = schema.parse(data);

  const modules = new Set(raw.modules.filter((m): m is (typeof MODULE_CODES)[number] =>
    (MODULE_CODES as readonly string[]).includes(m),
  ));
  const limits: Entitlements["limits"] = {};
  for (const key of LIMIT_KEYS) if (key in raw.limits) limits[key] = raw.limits[key];

  return {
    status: raw.status,
    modules,
    limits,
    planCode: raw.plan_code,
    trialEndsAt: raw.trial_ends_at ? new Date(raw.trial_ends_at) : null,
  };
}

/** Días de prueba restantes (redondeo hacia arriba). */
export function trialDaysLeft(ent: OrgEntitlements, now = new Date()): number | null {
  if (ent.status !== "trialing" || !ent.trialEndsAt) return null;
  return Math.max(0, Math.ceil((ent.trialEndsAt.getTime() - now.getTime()) / 86_400_000));
}
