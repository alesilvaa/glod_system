import "server-only";

import { createClient } from "@/lib/supabase/server";
import { reportSchema, type Period, type Report } from "./types";

export async function getReport(orgId: string, branchId: string | null, period: Period): Promise<Report> {
  const supabase = await createClient();
  // _branch null = todas las sucursales (los tipos generados no marcan el parámetro como nullable).
  const { data, error } = await supabase.rpc("report_summary", { _org: orgId, _branch: branchId as string, _period: period });
  if (error) throw error;
  return reportSchema.parse(data);
}
