"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireContext } from "@/modules/core/tenants/context";

const entrySchema = z.object({
  staffId: z.guid().nullable(),
  period: z.enum(["day", "week", "month"]),
  targetGs: z.number().int().positive().max(10_000_000_000).nullable(),
});
export type GoalEntry = z.infer<typeof entrySchema>;

/**
 * Guarda las metas de ingresos de la sucursal actual: staffId null = meta de la sucursal.
 * Monto vacío = sin meta (se borra).
 */
export async function saveGoals(entries: GoalEntry[]): Promise<{ ok: boolean; error?: string }> {
  const parsed = z.array(entrySchema).max(200).safeParse(entries);
  if (!parsed.success) return { ok: false, error: "Revisá los montos: tienen que ser números enteros mayores a cero." };
  const ctx = await requireContext("/panel/metas");
  const supabase = await createClient();

  for (const e of parsed.data) {
    const branchId = e.staffId ? null : ctx.branch.id;
    let q = supabase.from("goals").select("id").eq("org_id", ctx.org.id).eq("metric", "revenue").eq("period", e.period);
    q = branchId ? q.eq("branch_id", branchId) : q.is("branch_id", null);
    q = e.staffId ? q.eq("staff_id", e.staffId) : q.is("staff_id", null);
    const { data: existing, error: readError } = await q.maybeSingle();
    if (readError) return { ok: false, error: "No pudimos leer las metas." };

    const { error } = e.targetGs === null
      ? existing ? await supabase.from("goals").delete().eq("id", existing.id) : { error: null }
      : existing
        ? await supabase.from("goals").update({ target: e.targetGs }).eq("id", existing.id)
        : await supabase.from("goals").insert({
            org_id: ctx.org.id, branch_id: branchId, staff_id: e.staffId, metric: "revenue", period: e.period, target: e.targetGs,
          });
    if (error) {
      return { ok: false, error: error.code === "42501" ? "No tenés permiso para cambiar metas." : "No pudimos guardar las metas." };
    }
  }
  refresh();
  return { ok: true };
}
