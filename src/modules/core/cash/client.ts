"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { queueErrorMessage } from "@/modules/core/queue/client";

export const PAYMENT_METHODS = ["cash", "transfer", "qr", "card"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: "Efectivo",
  transfer: "Transferencia",
  qr: "QR",
  card: "Tarjeta",
};

const summarySchema = z.object({
  id: z.string(),
  status: z.enum(["open", "closed"]),
  label: z.string().nullable(),
  opening_gs: z.number(),
  opened_at: z.string(),
  closed_at: z.string().nullable(),
  counted_gs: z.number().nullable(),
  difference_gs: z.number().nullable(),
  expected_gs: z.number(),
  by_method: z.record(z.enum(PAYMENT_METHODS), z.number()),
  sales_count: z.number(),
  movements: z.array(z.object({
    id: z.string(), kind: z.enum(["expense", "withdrawal", "deposit"]), amount_gs: z.number(), note: z.string(), created_at: z.string(),
  })),
});
export type CashSummary = z.infer<typeof summarySchema>;

export const cashKey = (sessionId: string) => ["cash", sessionId] as const;

export function useCashSummary(sessionId: string) {
  return useQuery({
    queryKey: cashKey(sessionId),
    queryFn: async () => {
      const { data, error } = await createClient().rpc("cash_summary", { _session: sessionId });
      if (error) throw error;
      return summarySchema.parse(data);
    },
    refetchInterval: 15_000,
  });
}

type CashRpc =
  | { fn: "open_cash"; args: { _branch: string; _opening_gs: number; _label?: string } }
  | { fn: "add_cash_movement"; args: { _session: string; _kind: "expense" | "withdrawal" | "deposit"; _amount_gs: number; _note: string } }
  | { fn: "close_cash"; args: { _session: string; _counted_gs: number; _note?: string } }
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
      router.refresh();
    },
  });
}
