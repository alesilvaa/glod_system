import { Suspense } from "react";
import Link from "next/link";
import { EmptyState, LoadingState } from "@/components/states/states";
import { buttonVariants } from "@/components/ui/button";
import { getOpenSession } from "@/modules/core/cash/queries";
import { Checkout } from "@/modules/core/sales/components/checkout";
import { getBranchStaff, getSellableCatalog } from "@/modules/core/sales/queries";
import { requireContext } from "@/modules/core/tenants/context";
import { can } from "@/modules/platform/entitlements";

export const metadata = { title: "Cobro" };

async function CheckoutPage({ searchParams }: { searchParams: PageProps<"/mostrador/cobro">["searchParams"] }) {
  const ctx = await requireContext("/mostrador/cobro");
  const [session, catalog, staff, params] = await Promise.all([
    getOpenSession(ctx.branch.id),
    getSellableCatalog(ctx.org.id, ctx.branch.id, can(ctx.entitlements, "module:inventory")),
    getBranchStaff(ctx.branch.id),
    searchParams,
  ]);
  if (!session) {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <EmptyState className="max-w-md" title="La caja está cerrada" description="Abrí la caja para poder cobrar."
          action={<Link href="/mostrador/caja" className={buttonVariants({ size: "touch" })}>Abrir caja</Link>} />
      </main>
    );
  }
  const visita = typeof params.visita === "string" ? params.visita : null;
  return <Checkout key={visita ?? "none"} branchId={ctx.branch.id} orgId={ctx.org.id} catalog={catalog} staff={staff} initialVisitId={visita} />;
}

export default function Page({ searchParams }: PageProps<"/mostrador/cobro">) {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <CheckoutPage searchParams={searchParams} />
    </Suspense>
  );
}
