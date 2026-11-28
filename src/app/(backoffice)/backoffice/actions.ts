"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: boolean; error?: string; message?: string };
const fail = (e: { code?: string; message: string }): Result => ({ ok: false, error: e.code === "42501" || e.code === "P0001" ? e.message : "No se pudo." });

// Cada RPC valida que el usuario sea administrador de la plataforma (y deja auditoría).
export async function extendTrial(orgId: string, days: number): Promise<Result> {
  const { error } = await (await createClient()).rpc("bo_extend_trial", { _org: orgId, _days: days });
  if (error) return fail(error);
  refresh();
  return { ok: true, message: `Prueba extendida ${days} días` };
}

export async function activatePlan(orgId: string, plan: string, months: number): Promise<Result> {
  const { error } = await (await createClient()).rpc("bo_activate_plan", { _org: orgId, _plan: plan, _months: months });
  if (error) return fail(error);
  refresh();
  return { ok: true, message: `Plan activado por ${months} ${months === 1 ? "mes" : "meses"}` };
}

export async function setExtraBranches(orgId: string, extra: number): Promise<Result> {
  const { error } = await (await createClient()).rpc("bo_set_extra_branches", { _org: orgId, _extra: extra });
  if (error) return fail(error);
  refresh();
  return { ok: true, message: "Sucursales extra actualizadas" };
}
