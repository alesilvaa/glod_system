import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { ProductRow, ServiceRow, StaffRow } from "./types";

export const STAFF_PHOTOS_BUCKET = "staff-photos";

/** Servicios del negocio (todos: la tabla filtra activos/inactivos). */
export async function getServices(orgId: string): Promise<ServiceRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("services").select("*").eq("org_id", orgId).order("sort").order("name");
  if (error) throw error;
  return (data ?? []).map((s) => ({
    id: s.id, name: s.name, priceGs: s.price_gs, durationMin: s.duration_min, commissionPct: s.commission_pct, active: s.active,
  }));
}

/** Productos con el stock de la sucursal actual. */
export async function getProducts(orgId: string, branchId: string): Promise<ProductRow[]> {
  const supabase = await createClient();
  const [products, stock] = await Promise.all([
    supabase.from("products").select("*").eq("org_id", orgId).order("sort").order("name"),
    supabase.from("stock_levels").select("product_id, qty").eq("branch_id", branchId),
  ]);
  for (const r of [products, stock]) if (r.error) throw r.error;
  const qty = new Map((stock.data ?? []).map((s) => [s.product_id, s.qty]));
  return (products.data ?? []).map((p) => ({
    id: p.id, name: p.name, priceGs: p.price_gs, costGs: p.cost_gs, commissionPct: p.commission_pct,
    trackStock: p.track_stock, minStock: p.min_stock, active: p.active, qty: qty.get(p.id) ?? 0,
  }));
}

/** Barberos de todas las sucursales del negocio. */
export async function getStaff(orgId: string): Promise<StaffRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("staff")
    .select("id, display_name, chair_label, branch_id, default_commission_pct, active, photo_url, user_id, branches(name)")
    .eq("org_id", orgId)
    .order("display_name");
  if (error) throw error;
  const storage = supabase.storage.from(STAFF_PHOTOS_BUCKET);
  return (data ?? []).map((m) => ({
    id: m.id, displayName: m.display_name, chairLabel: m.chair_label, branchId: m.branch_id, branchName: m.branches?.name ?? "",
    commissionPct: m.default_commission_pct, active: m.active, photoPath: m.photo_url,
    photoUrl: m.photo_url ? storage.getPublicUrl(m.photo_url).data.publicUrl : null, hasLogin: m.user_id !== null,
  }));
}
