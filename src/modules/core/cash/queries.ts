import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type OpenSession = { id: string; openingGs: number; openedAt: string; label: string | null };

/** Caja abierta de la sucursal (o null). Recepción y arriba (RLS). */
export const getOpenSession = cache(async (branchId: string): Promise<OpenSession | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cash_sessions")
    .select("id, opening_gs, opened_at, label")
    .eq("branch_id", branchId)
    .eq("status", "open")
    .maybeSingle();
  if (error) throw error;
  return data ? { id: data.id, openingGs: data.opening_gs, openedAt: data.opened_at, label: data.label } : null;
});
