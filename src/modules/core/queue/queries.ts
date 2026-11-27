import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { ServiceOption } from "./types";

/** Servicios activos del negocio (para dar número y cargar lo realizado). */
export async function getActiveServices(orgId: string): Promise<ServiceOption[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("services")
    .select("id, name, price_gs, duration_min")
    .eq("org_id", orgId)
    .eq("active", true)
    .order("sort")
    .order("name");
  if (error) throw error;
  return (data ?? []).map((s) => ({ id: s.id, name: s.name, priceGs: s.price_gs, durationMin: s.duration_min }));
}
