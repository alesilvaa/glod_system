import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { AppContext } from "@/modules/core/tenants/context";
import type { CatalogData } from "./types";

export const STAFF_PHOTOS_BUCKET = "staff-photos";

export async function getCatalog(ctx: AppContext): Promise<CatalogData> {
  const supabase = await createClient();
  const [services, products, stock, staff] = await Promise.all([
    supabase.from("services").select("*").eq("org_id", ctx.org.id).order("active", { ascending: false }).order("sort").order("name"),
    supabase.from("products").select("*").eq("org_id", ctx.org.id).order("active", { ascending: false }).order("sort").order("name"),
    supabase.from("stock_levels").select("product_id, qty").eq("branch_id", ctx.branch.id),
    supabase
      .from("staff")
      .select("id, display_name, chair_label, branch_id, default_commission_pct, active, photo_url, user_id, branches(name)")
      .eq("org_id", ctx.org.id)
      .order("active", { ascending: false })
      .order("display_name"),
  ]);
  for (const r of [services, products, stock, staff]) if (r.error) throw r.error;

  const qtyByProduct = new Map((stock.data ?? []).map((s) => [s.product_id, s.qty]));
  const storage = supabase.storage.from(STAFF_PHOTOS_BUCKET);

  return {
    services: (services.data ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      priceGs: s.price_gs,
      durationMin: s.duration_min,
      commissionPct: s.commission_pct,
      active: s.active,
    })),
    products: (products.data ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      priceGs: p.price_gs,
      costGs: p.cost_gs,
      commissionPct: p.commission_pct,
      trackStock: p.track_stock,
      minStock: p.min_stock,
      active: p.active,
      qty: qtyByProduct.get(p.id) ?? 0,
    })),
    staff: (staff.data ?? []).map((m) => ({
      id: m.id,
      displayName: m.display_name,
      chairLabel: m.chair_label,
      branchId: m.branch_id,
      branchName: m.branches?.name ?? "",
      commissionPct: m.default_commission_pct,
      active: m.active,
      photoPath: m.photo_url,
      photoUrl: m.photo_url ? storage.getPublicUrl(m.photo_url).data.publicUrl : null,
      hasLogin: m.user_id !== null,
    })),
  };
}
