import { CounterNav } from "@/components/layout/counter-nav";
import { getOpenSession } from "@/modules/core/cash/queries";
import { requireContext } from "@/modules/core/tenants/context";

/** Pestañas del mostrador solo para el cajero: el dueño y el encargado tienen el menú lateral. */
export async function CounterNavSlot() {
  const ctx = await requireContext("/mostrador");
  if (ctx.role !== "reception") return null;
  const session = await getOpenSession(ctx.branch.id);
  return <CounterNav branchId={ctx.branch.id} cashOpen={session !== null} />;
}
