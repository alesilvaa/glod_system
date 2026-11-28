"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireContext } from "./context";

type Result = { ok: boolean; error?: string; message?: string };
const fail = (e: { code?: string; message: string }): Result => ({
  ok: false,
  error: e.code === "P0001" ? e.message : e.code === "42501" ? "No tenés permiso para cambiar esto." : e.code === "23514" ? "Hay un dato fuera de rango." : "No pudimos guardar.",
});

/** "0981 123-456" → "595981123456" (formato internacional de Paraguay para WhatsApp). */
function normalizePhone(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("595")) return d;
  return d.startsWith("0") ? `595${d.slice(1)}` : `595${d}`;
}

export async function saveBusiness(input: { name: string; phone?: string }): Promise<Result> {
  const parsed = z.object({ name: z.string().trim().min(2, "Mínimo 2 letras").max(80), phone: z.string().max(20).optional() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const phone = parsed.data.phone === undefined ? undefined : normalizePhone(parsed.data.phone);
  if (phone && !/^[0-9]{9,15}$/.test(phone)) return { ok: false, error: "El celular no es válido." };
  const ctx = await requireContext("/panel/configuracion");
  const { error } = await (await createClient()).from("organizations")
    .update({ name: parsed.data.name, ...(phone !== undefined ? { contact_phone: phone } : {}) }).eq("id", ctx.org.id);
  if (error) return fail(error);
  refresh();
  return { ok: true, message: "Negocio actualizado" };
}

const settingsSchema = z.object({
  commissionMode: z.enum(["none", "percentage"]),
  barberCanCharge: z.boolean(),
  maxActiveTicketsPerPhone: z.number().int().min(1).max(10),
});

export async function saveSettings(input: z.infer<typeof settingsSchema>): Promise<Result> {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Revisá los valores." };
  const ctx = await requireContext("/panel/configuracion");
  const v = parsed.data;
  const { error } = await (await createClient()).from("org_settings").update({
    commission_mode: v.commissionMode, barber_can_charge: v.barberCanCharge,
    max_active_tickets_per_phone: v.maxActiveTicketsPerPhone, updated_at: new Date().toISOString(),
  }).eq("org_id", ctx.org.id);
  if (error) return fail(error);
  refresh();
  return { ok: true, message: "Ajustes guardados" };
}

const branchSchema = z.object({
  id: z.guid().optional(),
  name: z.string().trim().min(2, "Mínimo 2 letras").max(80),
  address: z.string().trim().max(160),
  active: z.boolean(),
  qrCheckinEnabled: z.boolean(),
});

export async function saveBranch(input: z.infer<typeof branchSchema>): Promise<Result> {
  const parsed = branchSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const ctx = await requireContext("/panel/configuracion");
  const v = parsed.data;
  const row = { name: v.name, address: v.address || null, active: v.active, qr_checkin_enabled: v.qrCheckinEnabled };
  const supabase = await createClient();
  const { error } = v.id
    ? await supabase.from("branches").update(row).eq("id", v.id).eq("org_id", ctx.org.id)
    : await supabase.from("branches").insert({ ...row, org_id: ctx.org.id });
  if (error) return fail(error);
  refresh();
  return { ok: true, message: v.id ? "Sucursal actualizada" : "Sucursal creada" };
}

export async function regenerateTvLink(branchId: string): Promise<Result> {
  await requireContext("/panel/configuracion");
  const { error } = await (await createClient()).rpc("regenerate_display_token", { _branch: branchId });
  if (error) return fail(error);
  refresh();
  return { ok: true, message: "Enlace de TV renovado. El anterior dejó de funcionar." };
}
