import { CounterNav } from "@/components/layout/counter-nav";
import { createClient } from "@/lib/supabase/server";
import { getOpenSession } from "@/modules/core/cash/queries";
import { requireContext } from "@/modules/core/tenants/context";

/** Pestañas del mostrador con el estado real de la caja (se lee en el servidor). */
export async function CounterNavSlot() {
  const ctx = await requireContext("/mostrador");
  if (!["owner", "manager", "reception"].includes(ctx.role)) return null;
  const [session, { data: branch }] = await Promise.all([
    getOpenSession(ctx.branch.id),
    (await createClient()).from("branches").select("display_token").eq("id", ctx.branch.id).single(),
  ]);
  return <CounterNav cashOpen={session !== null} tvHref={branch ? `/tv/${branch.display_token}` : null} />;
}
