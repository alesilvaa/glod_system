import "server-only";

import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { LIMIT_KEYS, MODULE_CODES, type Entitlements, type ModuleCode } from ".";

const schema = z.object({
  status: z.enum(["trialing", "expired", "active", "canceled"]),
  phase: z.enum(["trial", "active", "grace", "read_only", "canceled"]),
  plan_code: z.string().nullable(),
  requested_plan_code: z.string().nullable(),
  trial_ends_at: z.string().nullable(),
  ends_at: z.string().nullable(),
  grace_until: z.string().nullable(),
  modules: z.array(z.string()),
  limits: z.record(z.string(), z.number().int().nullable()),
});

export type OrgEntitlements = Entitlements & {
  planCode: string | null;
  requestedPlanCode: string | null;
  /** Fin de la prueba o del período pago (medianoche, hora del negocio). */
  endsAt: Date | null;
  /** Fin de los 3 días de gracia. */
  graceUntil: Date | null;
};

/** Entitlements del negocio, resueltos por la base (get_entitlements). */
export async function fetchEntitlements(supabase: SupabaseClient<Database>, orgId: string): Promise<OrgEntitlements> {
  const { data, error } = await supabase.rpc("get_entitlements", { _org: orgId });
  if (error) throw error;
  return parseEntitlements(data);
}

/** Convierte lo que devuelve get_entitlements (también dentro de get_app_context). */
export function parseEntitlements(data: unknown): OrgEntitlements {
  const raw = schema.parse(data);
  const modules = new Set(raw.modules.filter((m): m is ModuleCode => (MODULE_CODES as readonly string[]).includes(m)));
  const limits: Entitlements["limits"] = {};
  for (const key of LIMIT_KEYS) if (key in raw.limits) limits[key] = raw.limits[key];
  return {
    status: raw.status,
    phase: raw.phase,
    modules,
    limits,
    planCode: raw.plan_code,
    requestedPlanCode: raw.requested_plan_code,
    endsAt: raw.ends_at ? new Date(raw.ends_at) : null,
    graceUntil: raw.grace_until ? new Date(raw.grace_until) : null,
  };
}
