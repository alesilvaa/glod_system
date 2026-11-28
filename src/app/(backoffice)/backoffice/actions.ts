"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: boolean; error?: string; message?: string };
const fail = (e: { code?: string; message: string }): Result => ({ ok: false, error: e.code === "42501" || e.code === "P0001" ? e.message : "No se pudo." });

// Cada RPC valida que el usuario sea administrador de la plataforma (y deja auditoría).
export async function registerPayment(input: {
  orgId: string; plan: string; months: number; amountGs: number; method: "transfer" | "cash" | "card" | "other"; reference: string; note: string;
}): Promise<Result> {
  const { error } = await (await createClient()).rpc("bo_register_payment", {
    _org: input.orgId, _plan: input.plan, _months: input.months, _amount_gs: input.amountGs, _method: input.method,
    _reference: input.reference || undefined, _note: input.note || undefined,
  });
  if (error) return fail(error);
  refresh();
  return { ok: true, message: "Pago registrado y plan activado" };
}

export async function extendTrial(orgId: string, days: number): Promise<Result> {
  const { error } = await (await createClient()).rpc("bo_extend_trial", { _org: orgId, _days: days });
  if (error) return fail(error);
  refresh();
  return { ok: true, message: `Prueba extendida ${days} días` };
}

export async function setExtraBranches(orgId: string, extra: number): Promise<Result> {
  const { error } = await (await createClient()).rpc("bo_set_extra_branches", { _org: orgId, _extra: extra });
  if (error) return fail(error);
  refresh();
  return { ok: true, message: "Sucursales extra actualizadas" };
}

export async function suspendOrg(orgId: string, reason: string): Promise<Result> {
  const { error } = await (await createClient()).rpc("bo_suspend", { _org: orgId, _reason: reason });
  if (error) return fail(error);
  refresh();
  return { ok: true, message: "Negocio suspendido" };
}

export async function listPayments(orgId: string) {
  const { data, error } = await (await createClient()).rpc("bo_list_payments", { _org: orgId });
  if (error) return [];
  return data as { id: string; paid_at: string; plan_code: string; months: number; amount_gs: number; method: string; reference: string | null; period_end: string }[];
}
