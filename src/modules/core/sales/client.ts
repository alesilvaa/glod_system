"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { formatGs } from "@/lib/money";
import { queueKey } from "@/modules/core/queue/client";
import { saleSchema } from "./history";

/** Ventas de un día o de una caja (nunca las dos). `live`: se refresca sola. */
export function useSales(branchId: string, by: { day: string } | { sessionId: string }, live: boolean) {
  const args = "day" in by ? { _date: by.day } : { _session: by.sessionId };
  return useQuery({
    queryKey: ["sales", branchId, args],
    queryFn: async () => {
      const { data, error } = await createClient().rpc("list_sales", { _branch: branchId, ...args });
      if (error) throw error;
      return z.array(saleSchema).parse(data);
    },
    refetchInterval: live ? 15_000 : false,
  });
}

export type ChargeResult = { sale_id: string; total_gs: number; change_gs: number; repeated: boolean; ticket_no?: number };
type PaymentArg = { method: string; amount: number | null; tendered: number | null };

type ChargeCall =
  | { fn: "register_service"; args: { _branch: string; _staff: string; _items: { type: string; id: string; qty: number }[];
      _payments: PaymentArg[]; _customer_name?: string; _customer_phone?: string; _customer?: string } }
  | { fn: "finish_and_charge"; args: { _visit: string; _items: { service_id?: string; product_id?: string; qty?: number }[]; _payments: PaymentArg[] } }
  | { fn: "complete_sale"; args: { _branch: string; _items: { type: string; id: string; qty: number; staff_id: string | null }[];
      _payments: PaymentArg[]; _visit?: string } };

/**
 * Cobro (registrar y cobrar, terminar y cobrar, o cobrar un turno/venta). El pedido lleva un id que
 * se mantiene hasta que sale bien: un reintento (doble toque, se cortó internet) no cobra dos veces.
 */
export function useCharge(branchId: string) {
  const qc = useQueryClient();
  const router = useRouter();
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const mutation = useMutation({
    mutationFn: async (call: ChargeCall): Promise<ChargeResult> => {
      const { data, error } = await createClient().rpc(call.fn, { ...call.args, _client_request_id: requestId } as never);
      if (error) throw error;
      return data as ChargeResult;
    },
    onSuccess: () => {
      setRequestId(crypto.randomUUID());
      qc.invalidateQueries({ queryKey: queueKey(branchId) });
      qc.invalidateQueries({ queryKey: ["nav"] });
      qc.invalidateQueries({ queryKey: ["sales", branchId] });
      qc.invalidateQueries({ queryKey: ["cash"] });
      router.refresh(); // stock de productos
    },
  });
  return { ...mutation, newRequest: () => setRequestId(crypto.randomUUID()) };
}

/** "Cobrado · Gs. 50.000" con el vuelto bien visible. */
export function chargedToast(who: string, data: ChargeResult) {
  toast.success(`Cobrado ${who} · ${formatGs(data.total_gs)}`, {
    description: data.change_gs > 0 ? `Vuelto: ${formatGs(data.change_gs)}` : undefined,
    duration: data.change_gs > 0 ? 8000 : 4000,
  });
}

/** El error de cobro más común tiene salida: abrir la caja. */
export function isCashClosed(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { hint?: string }).hint === "cash_closed";
}
