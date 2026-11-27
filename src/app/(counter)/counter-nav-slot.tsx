import { CounterNav } from "@/components/layout/counter-nav";
import { getOpenSession } from "@/modules/core/cash/queries";
import { requireContext } from "@/modules/core/tenants/context";

/** Pestañas del mostrador con el estado real de la caja (se lee en el servidor). */
export async function CounterNavSlot() {
  const ctx = await requireContext("/mostrador");
  if (!["owner", "manager", "reception"].includes(ctx.role)) return null;
  return <CounterNav cashOpen={(await getOpenSession(ctx.branch.id)) !== null} />;
}
