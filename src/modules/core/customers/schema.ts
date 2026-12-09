import { z } from "zod";

const stats = {
  visits: z.number(),
  last_visit_at: z.string().nullable(),
  spent_gs: z.number(),
  usual_staff: z.string().nullable(),
};

/** Resultado de la búsqueda al dar número (search_customers). */
export const customerMatchSchema = z.object({ id: z.string(), name: z.string(), phone: z.string(), ...stats });
export type CustomerMatch = z.infer<typeof customerMatchSchema>;

/** Fila de la lista de clientes (list_customers). */
export const customerRowSchema = z.object({
  id: z.string(), name: z.string(), phone: z.string(), notes: z.string().nullable(),
  source: z.enum(["counter", "qr", "manual"]), created_at: z.string(), ...stats,
});
export type CustomerRow = z.infer<typeof customerRowSchema>;

/** Ficha con historial (get_customer). */
export const customerDetailSchema = customerRowSchema.extend({
  history: z.array(z.object({
    id: z.string(), created_at: z.string(), branch: z.string(), ticket_no: z.number(),
    status: z.enum(["waiting", "called", "in_service", "pending_payment", "done", "cancelled", "no_show"]),
    served_by: z.string().nullable(), items: z.array(z.string()), total_gs: z.number().nullable(),
  })),
});
export type CustomerDetail = z.infer<typeof customerDetailSchema>;

export const SOURCE_LABEL: Record<CustomerRow["source"], string> = { counter: "Mostrador", qr: "QR", manual: "Cargado a mano" };

const DAY = 86_400_000;
/** Para filtrar: vino en los últimos 30 días, hace más, o nunca (cargado a mano). */
export function recency(c: Pick<CustomerRow, "last_visit_at">, now = new Date()): "recent" | "away" | "never" {
  if (!c.last_visit_at) return "never";
  return now.getTime() - new Date(c.last_visit_at).getTime() <= 30 * DAY ? "recent" : "away";
}
