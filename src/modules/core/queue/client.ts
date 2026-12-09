"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { queueStateSchema, type QueueState, type StaffStatus } from "./types";

/** La fila se refresca cada 5 s (docs/architecture.md §1: polling primero, Realtime después). */
export const QUEUE_REFRESH_MS = 5_000;

export const queueKey = (branchId: string) => ["queue", branchId] as const;

export function useQueue(branchId: string) {
  return useQuery({
    queryKey: queueKey(branchId),
    queryFn: async (): Promise<QueueState> => {
      const { data, error } = await createClient().rpc("get_queue", { _branch: branchId });
      if (error) throw error;
      return queueStateSchema.parse(data);
    },
    refetchInterval: QUEUE_REFRESH_MS,
    refetchOnWindowFocus: true,
  });
}

type PgError = { code?: string; message: string };

/** Mensajes de la base → persona. Los de negocio (P0001) ya vienen en español. */
export function queueErrorMessage(error: PgError): string {
  if (error.code === "P0001") return error.message;
  if (error.code === "42501") return error.message.startsWith("Tu cuenta") ? error.message : "No tenés permiso para hacer esto.";
  if (error.code === "P0002") return "Ese turno ya no existe. Actualizamos la fila.";
  if (/fetch|network/i.test(error.message)) return "Sin conexión. Probá de nuevo cuando vuelva internet.";
  return "No pudimos completar la acción. Probá de nuevo.";
}

type Rpc =
  | { fn: "create_visit"; args: { _branch: string; _customer_name: string; _customer_phone?: string; _customer?: string; _requested_staff?: string; _service?: string } }
  | { fn: "call_next"; args: { _staff: string; _start?: boolean } }
  | { fn: "start_walk_in"; args: { _staff: string; _customer_name?: string; _customer_phone?: string; _service?: string; _customer?: string } }
  | { fn: "start_visit"; args: { _visit: string } }
  | { fn: "finish_visit"; args: { _visit: string; _items: { service_id?: string; product_id?: string; qty?: number }[] } }
  | { fn: "mark_no_show"; args: { _visit: string } }
  | { fn: "requeue_visit"; args: { _visit: string } }
  | { fn: "cancel_visit"; args: { _visit: string } }
  | { fn: "undo_cancel_visit"; args: { _visit: string } }
  | { fn: "set_staff_status"; args: { _staff: string; _status: StaffStatus } }
  | { fn: "update_visit"; args: { _visit: string; _customer_name: string; _customer_phone: string; _requested_staff: string; _service: string } };

export type VisitResult = { id: string; ticket_no: number; customer_name: string; status: string; public_token: string } | null;

/** Ejecuta una RPC de la fila y refresca. Muestra el error en un toast. */
export function useQueueAction(branchId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (call: Rpc): Promise<VisitResult> => {
      // Las RPC validan rol, sucursal y transición en la base (security definer con chequeos explícitos).
      const { data, error } = await createClient().rpc(call.fn, call.args as never);
      if (error) throw error;
      return (data ?? null) as VisitResult;
    },
    onError: (error: PgError) => toast.error(queueErrorMessage(error)),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queueKey(branchId) });
      qc.invalidateQueries({ queryKey: ["nav"] });
    },
  });
}
