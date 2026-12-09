"use server";

import { refresh } from "next/cache";
import type { PostgrestError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { STAFF_PHOTOS_BUCKET } from "./queries";
import { requireContext } from "@/modules/core/tenants/context";
import {
  productSchema,
  serviceSchema,
  staffSchema,
  stockAdjustSchema,
  type ProductInput,
  type ServiceInput,
  type StaffInput,
  type StockAdjustInput,
} from "./schema";
import type { ActionResult } from "./types";

/** Errores de Postgres → mensajes para la persona (los de negocio ya vienen en español). */
function toResult(error: PostgrestError | null, duplicate = "Ya existe uno con ese nombre."): ActionResult {
  if (!error) return { ok: true };
  switch (error.code) {
    case "23505":
      return { ok: false, error: duplicate };
    case "42501":
      return { ok: false, error: "No tenés permiso para hacer esto. Pedile al dueño." };
    case "P0001":
      return { ok: false, error: error.message };
    case "23514":
      return { ok: false, error: "Hay un dato fuera de rango. Revisá los valores." };
    default:
      return { ok: false, error: "No pudimos guardar. Probá de nuevo." };
  }
}

/** Los nuevos van al final de la lista (orden siguiente al último). */
async function nextSort(table: "services" | "products", orgId: string): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase.from(table).select("sort").eq("org_id", orgId).order("sort", { ascending: false }).limit(1).maybeSingle();
  return (data?.sort ?? 0) + 1;
}

function invalid(issues: { message: string }[]): ActionResult {
  return { ok: false, error: issues[0]?.message ?? "Revisá los datos." };
}

export async function saveService(input: ServiceInput): Promise<ActionResult> {
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  const ctx = await requireContext();
  const supabase = await createClient();
  const v = parsed.data;
  const row = {
    name: v.name,
    price_gs: v.priceGs,
    duration_min: v.durationMin,
    commission_pct: v.commissionPct,
    active: v.active,
  };
  const { error } = v.id
    ? await supabase.from("services").update(row).eq("id", v.id).eq("org_id", ctx.org.id)
    : await supabase.from("services").insert({ ...row, org_id: ctx.org.id, sort: await nextSort("services", ctx.org.id) });
  const result = toResult(error, "Ya hay un servicio con ese nombre.");
  if (result.ok) refresh();
  return result;
}

export async function saveProduct(input: ProductInput): Promise<ActionResult> {
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  const ctx = await requireContext();
  const supabase = await createClient();
  const v = parsed.data;
  const row = {
    name: v.name,
    price_gs: v.priceGs,
    cost_gs: v.costGs,
    commission_pct: v.commissionPct,
    track_stock: v.trackStock,
    min_stock: v.minStock,
    active: v.active,
  };
  const { error } = v.id
    ? await supabase.from("products").update(row).eq("id", v.id).eq("org_id", ctx.org.id)
    : await supabase.from("products").insert({ ...row, org_id: ctx.org.id, sort: await nextSort("products", ctx.org.id) });
  const result = toResult(error, "Ya hay un producto con ese nombre.");
  if (result.ok) refresh();
  return result;
}

export async function saveStaff(input: StaffInput): Promise<ActionResult> {
  const parsed = staffSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  const ctx = await requireContext();
  const supabase = await createClient();
  const v = parsed.data;
  // La foto tiene que estar en la carpeta del negocio.
  if (v.photoPath && !v.photoPath.startsWith(`${ctx.org.id}/`)) return { ok: false, error: "Foto inválida." };
  const previous = v.id
    ? (await supabase.from("staff").select("photo_url").eq("id", v.id).eq("org_id", ctx.org.id).maybeSingle()).data?.photo_url ?? null
    : null;
  const row = {
    display_name: v.displayName,
    chair_label: v.chairLabel || null,
    branch_id: v.branchId,
    default_commission_pct: v.commissionPct,
    active: v.active,
    photo_url: v.photoPath,
  };
  const { error } = v.id
    ? await supabase.from("staff").update(row).eq("id", v.id).eq("org_id", ctx.org.id)
    : await supabase.from("staff").insert({ ...row, org_id: ctx.org.id });
  const result = toResult(error);
  if (result.ok) {
    // Si cambió o se quitó la foto, se borra la anterior (no quedan fotos sueltas en Storage).
    if (previous && previous !== v.photoPath) await supabase.storage.from(STAFF_PHOTOS_BUCKET).remove([previous]);
    refresh();
  }
  return result;
}

const TABLE = { service: "services", product: "products", staff: "staff" } as const;

/** Activar o desactivar desde el menú "⋯" de la tabla (nada se borra). El tope de barberos lo controla la base. */
export async function setCatalogActive(kind: keyof typeof TABLE, id: string, active: boolean): Promise<ActionResult> {
  const ctx = await requireContext();
  const { error } = await (await createClient()).from(TABLE[kind]).update({ active }).eq("id", id).eq("org_id", ctx.org.id);
  const result = toResult(error);
  if (result.ok) refresh();
  return result;
}

export async function adjustStock(input: StockAdjustInput): Promise<ActionResult> {
  const parsed = stockAdjustSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  const ctx = await requireContext();
  const supabase = await createClient();
  const v = parsed.data;
  const { data, error } = await supabase.rpc("adjust_stock", {
    _branch: ctx.branch.id,
    _product: v.productId,
    _kind: v.kind,
    _qty: v.qty,
    _note: v.note ?? undefined,
  });
  const result = toResult(error);
  if (!result.ok) return result;
  refresh();
  const qty = (data as { qty?: number } | null)?.qty;
  return { ok: true, message: qty === undefined ? undefined : `Stock actualizado: ${qty} en ${ctx.branch.name}.` };
}
