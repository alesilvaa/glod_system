"use client";

import { EmptyState, ErrorState, LoadingState } from "@/components/states/states";
import { useSales } from "../client";
import { SaleRows } from "./sale-rows";

/** Ventas de una caja (abierta o ya cerrada). */
export function SalesList({ branchId, sessionId, canVoid, live = true }: {
  branchId: string; sessionId: string; canVoid: boolean; live?: boolean;
}) {
  const query = useSales(branchId, { sessionId }, live);
  return (
    <section aria-label="Ventas del turno" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main">
      <h2 className="font-display text-headline-md uppercase">Ventas del turno</h2>
      {query.isPending ? (
        <LoadingState rows={2} />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState title={live ? "Todavía no hay ventas" : "No hubo ventas"} description={live ? "Los cobros de este turno aparecen acá." : undefined} />
      ) : (
        <SaleRows sales={query.data} canVoid={canVoid} label="Ventas del turno" />
      )}
    </section>
  );
}
