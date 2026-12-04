"use client";

import { EmptyState, ErrorState, LoadingState } from "@/components/states/states";
import { useSales } from "../client";
import { SaleRows } from "./sale-rows";
import { SalesTable } from "./sales-table";

/** Ventas de una caja. `table` en la caja de hoy; `list` dentro del panel de un cierre (angosto). */
export function SalesList({ branchId, sessionId, canVoid, live = true, variant = "table" }: {
  branchId: string; sessionId: string; canVoid: boolean; live?: boolean; variant?: "table" | "list";
}) {
  const query = useSales(branchId, { sessionId }, live);
  if (variant === "table") {
    return (
      <section aria-labelledby="ventas-turno" className="flex flex-col gap-3">
        <h2 id="ventas-turno" className="font-display text-headline-md uppercase">Ventas del turno</h2>
        <SalesTable compact sales={query.data ?? []} canVoid={canVoid} label="Ventas del turno"
          status={query.isPending ? "loading" : query.isError ? "error" : "ready"} onRetry={() => query.refetch()}
          empty={{ title: "Todavía no hay ventas", description: "Los cobros de este turno aparecen acá." }} />
      </section>
    );
  }
  return (
    <section aria-label="Ventas del turno" className="flex flex-col gap-2">
      <h3 className="text-label-lg text-text-muted">Ventas del turno</h3>
      {query.isPending ? <LoadingState rows={2} /> : query.isError ? <ErrorState onRetry={() => query.refetch()} /> : query.data.length === 0 ? (
        <EmptyState title="No hubo ventas" />
      ) : (
        <SaleRows sales={query.data} canVoid={canVoid} label="Ventas del turno" />
      )}
    </section>
  );
}
