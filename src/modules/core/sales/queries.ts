import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { CatalogItem } from "./types";

/** Servicios y productos activos con el stock de la sucursal (para cobrar). */
/** stockEnabled: control de stock (plan Pro). Sin él, los productos se venden sin descontar ni bloquear. */
export async function getSellableCatalog(orgId: string, branchId: string, stockEnabled: boolean): Promise<CatalogItem[]> {
  const supabase = await createClient();
  const [services, products, stock] = await Promise.all([
    supabase.from("services").select("id, name, price_gs").eq("org_id", orgId).eq("active", true).order("sort").order("name"),
    supabase.from("products").select("id, name, price_gs, track_stock").eq("org_id", orgId).eq("active", true).order("sort").order("name"),
    supabase.from("stock_levels").select("product_id, qty").eq("branch_id", branchId),
  ]);
  for (const r of [services, products, stock]) if (r.error) throw r.error;
  const qty = new Map((stock.data ?? []).map((s) => [s.product_id, s.qty]));
  return [
    ...(services.data ?? []).map((s) => ({ type: "service" as const, id: s.id, name: s.name, priceGs: s.price_gs, stock: null })),
    ...(products.data ?? []).map((p) => ({
      type: "product" as const, id: p.id, name: p.name, priceGs: p.price_gs, stock: stockEnabled && p.track_stock ? (qty.get(p.id) ?? 0) : null,
    })),
  ];
}

export async function getBranchStaff(branchId: string): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("staff").select("id, display_name").eq("branch_id", branchId).eq("active", true).order("display_name");
  if (error) throw error;
  return (data ?? []).map((s) => ({ id: s.id, name: s.display_name }));
}
