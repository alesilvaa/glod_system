"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireContext } from "@/modules/core/tenants/context";

export async function requestPlan(plan: string): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireContext("/panel/plan");
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_plan", { _org: ctx.org.id, _plan: plan });
  if (error) return { ok: false, error: error.code === "42501" ? "Solo el dueño elige el plan." : "No pudimos registrar el pedido." };
  refresh();
  return { ok: true };
}
