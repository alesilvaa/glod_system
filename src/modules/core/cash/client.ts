"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { queueErrorMessage } from "@/modules/core/queue/client";
import { PAYMENT_METHODS } from "./methods";

export { METHOD_LABEL, PAYMENT_METHODS, type PaymentMethod } from "./methods";

const summarySchema = z.object({
  id: z.string(),
  status: z.enum(["open", "closed"]),
  label: z.string().nullable(),
  opening_gs: z.number(),
  opened_at: z.string(),
  closed_at: z.string().nullable(),
  counted_gs: z.number().nullable(),
  difference_gs: z.number().nullable(),
  note: z.string().nullable(),
  opened_by: z.string().nullable(),
  closed_by: z.string().nullable(),
  expected_gs: z.number(),
  by_method: z.record(z.enum(PAYMENT_METHODS), z.number()),
  sales_count: z.number(),
  movements: z.array(z.object({
    id: z.string(), kind: z.enum(["expense", "withdrawal", "deposit"]), amount_gs: z.number(), note: z.string(), created_at: z.string(),
    created_by: z.string().nullable(), voided_at: z.string().nullable(), voided_by: z.string().nullable(), void_reason: z.string().nullable(),
    /** Compra de mercadería: qué entró al stock con este egreso. */
    items: z.array(z.object({ name: z.string(), qty: z.number() })).default([]),
  })),
  /** Efectivo que cobraron los barberos desde su celular y todavía no entregaron. */
  barber_cash: z.array(z.object({
    staff_id: z.string(), name: z.string(), collected_gs: z.number(), handed_gs: z.number(), pending_gs: z.number(),
  })).default([]),
});
export type CashSummary = z.infer<typeof summarySchema>;

export type CashMovement = CashSummary["movements"][number];

const closingSchema = z.object({
  id: z.string(), label: z.string().nullable(), opened_at: z.string(), closed_at: z.string(),
  opened_by: z.string().nullable(), closed_by: z.string().nullable(),
  expected_gs: z.number(), counted_gs: z.number(), difference_gs: z.number(), note: z.string().nullable(),
});
export type CashClosing = z.infer<typeof closingSchema>;

const CLOSINGS_PAGE = 20;

/** Cierres anteriores de la sucursal, de a 20 ("Ver más" sigue desde el último). */
export function useCashClosings(branchId: string) {
  return useInfiniteQuery({
    queryKey: ["cash", "closings", branchId],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await createClient().rpc("list_cash_closings", {
        _branch: branchId, _before: pageParam ?? undefined, _limit: CLOSINGS_PAGE,
      });
      if (error) throw error;
      return z.array(closingSchema).parse(data);
    },
    getNextPageParam: (last) => (last.length === CLOSINGS_PAGE ? last[last.length - 1].closed_at : undefined),
  });
}

export const cashKey = (sessionId: string) => ["cash", sessionId] as const;

export function useCashSummary(sessionId: string) {
  return useQuery({
    queryKey: cashKey(sessionId),
    queryFn: async () => {
      const { data, error } = await createClient().rpc("cash_summary", { _session: sessionId });
      if (error) throw error;
      return summarySchema.parse(data);
    },
    // Una caja cerrada ya no cambia.
    refetchInterval: (q) => (q.state.data?.status === "closed" ? false : 15_000),
  });
}

type CashRpc =
  | { fn: "open_cash"; args: { _branch: string; _opening_gs: number; _label?: string } }
  | { fn: "add_cash_movement"; args: { _session: string; _kind: "expense" | "withdrawal" | "deposit"; _amount_gs: number; _note: string } }
  | { fn: "close_cash"; args: { _session: string; _counted_gs: number; _note?: string } }
  | { fn: "void_cash_movement"; args: { _movement: string; _reason: string } }
  | { fn: "register_stock_purchase"; args: { _session: string; _amount_gs: number; _note: string; _items: { product_id: string; qty: number }[] } }
  | { fn: "receive_barber_cash"; args: { _session: string; _staff: string; _amount_gs: number } }
  | { fn: "void_sale"; args: { _sale: string; _reason: string } };

/** RPC de caja: muestra errores en español y refresca la página (estado de caja en el servidor). */
export function useCashAction() {
  const qc = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: async (call: CashRpc) => {
      const { data, error } = await createClient().rpc(call.fn, call.args as never);
      if (error) throw error;
      return data as Record<string, unknown> | null;
    },
    onError: (e: { code?: string; message: string }) => toast.error(queueErrorMessage(e)),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["cash"] });
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["queue"] });
      qc.invalidateQueries({ queryKey: ["history"] });
      qc.invalidateQueries({ queryKey: ["nav"] });
      router.refresh();
    },
  });
}
