import { z } from "zod";
import { PAYMENT_METHODS, type PaymentMethod } from "@/modules/core/cash/methods";

/** Una venta como la devuelve `list_sales` (sin costos ni comisiones). */
export const saleSchema = z.object({
  id: z.string(),
  created_at: z.string(),
  total_gs: z.number(),
  status: z.enum(["completed", "voided"]),
  ticket_no: z.number().nullable(),
  customer_name: z.string().nullable(),
  /** Origen del turno (counter, qr, walk_in…); null = venta de productos sin turno. */
  source: z.string().nullable().default(null),
  charged_by: z.string().nullable(),
  cash_label: z.string().nullable(),
  cash_open: z.boolean(),
  voided_at: z.string().nullable(),
  voided_by: z.string().nullable(),
  void_reason: z.string().nullable(),
  items: z.array(z.object({
    id: z.string(), type: z.enum(["service", "product"]), name: z.string(), qty: z.number(),
    unit_price_gs: z.number(), total_gs: z.number(), staff_id: z.string().nullable(), staff: z.string().nullable(),
  })),
  payments: z.array(z.object({
    id: z.string(), method: z.enum(PAYMENT_METHODS), amount_gs: z.number(), tendered_gs: z.number().nullable(),
  })),
});
export type Sale = z.infer<typeof saleSchema>;

export type SaleFilters = { staffId: string; method: PaymentMethod | ""; status: Sale["status"] | "" };
export const NO_FILTERS: SaleFilters = { staffId: "", method: "", status: "" };

/** Una venta entra si algún ítem es del barbero, algún pago usa ese medio y coincide el estado. */
export function filterSales(sales: Sale[], f: SaleFilters): Sale[] {
  return sales.filter((s) =>
    (!f.staffId || s.items.some((i) => i.staff_id === f.staffId)) &&
    (!f.method || s.payments.some((p) => p.method === f.method)) &&
    (!f.status || s.status === f.status));
}

/** Totales del día. Las anuladas no suman: solo se cuentan aparte. */
export function summarizeSales(sales: Sale[]) {
  const ok = sales.filter((s) => s.status === "completed");
  const total = ok.reduce((n, s) => n + s.total_gs, 0);
  return { count: ok.length, total, average: ok.length ? Math.round(total / ok.length) : null, voided: sales.length - ok.length };
}

/** Barberos que aparecen en las ventas (también los que ya no están activos), por nombre. */
export function staffInSales(sales: Sale[]): { id: string; name: string }[] {
  const map = new Map<string, string>();
  for (const s of sales) for (const i of s.items) if (i.staff_id) map.set(i.staff_id, i.staff ?? "Sin nombre");
  return [...map].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** Vuelto entregado (solo efectivo con "Recibido"). */
export function changeGiven(sale: Sale): number {
  return sale.payments.reduce((n, p) => n + (p.tendered_gs !== null ? p.tendered_gs - p.amount_gs : 0), 0);
}

export function saleTitle(sale: Sale): string {
  return sale.ticket_no !== null ? `#${sale.ticket_no} ${sale.customer_name ?? ""}`.trim() : "Venta de productos";
}
