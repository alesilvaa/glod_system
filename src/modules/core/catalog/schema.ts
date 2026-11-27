import { z } from "zod";

const name = z.string().trim().min(2, "Mínimo 2 letras").max(60, "Máximo 60 letras");
const money = z.number({ error: "Ingresá un monto" }).int("Sin decimales").min(0, "No puede ser negativo").max(100_000_000);
const pct = z.number().min(0, "Entre 0 y 100").max(100, "Entre 0 y 100").nullable();

export const serviceSchema = z.object({
  id: z.uuid().optional(),
  name,
  priceGs: money,
  durationMin: z.number({ error: "Ingresá minutos" }).int().min(5, "Mínimo 5 minutos").max(480, "Máximo 8 horas"),
  commissionPct: pct,
  active: z.boolean(),
});
export type ServiceInput = z.infer<typeof serviceSchema>;

export const productSchema = z.object({
  id: z.uuid().optional(),
  name,
  priceGs: money,
  costGs: money,
  commissionPct: pct,
  trackStock: z.boolean(),
  minStock: z.number().int().min(0, "No puede ser negativo").max(100_000),
  active: z.boolean(),
});
export type ProductInput = z.infer<typeof productSchema>;

export const staffSchema = z.object({
  id: z.uuid().optional(),
  displayName: z.string().trim().min(1, "Ingresá un nombre").max(40, "Máximo 40 letras"),
  chairLabel: z.string().trim().max(20, "Máximo 20 letras"),
  branchId: z.uuid("Elegí una sucursal"),
  commissionPct: z.number().min(0, "Entre 0 y 100").max(100, "Entre 0 y 100"),
  active: z.boolean(),
  photoPath: z.string().max(200).nullable(),
});
export type StaffInput = z.infer<typeof staffSchema>;

export const stockAdjustSchema = z.object({
  productId: z.uuid(),
  kind: z.enum(["purchase", "adjust"]),
  qty: z.number({ error: "Ingresá una cantidad" }).int("Sin decimales"),
  note: z.string().trim().max(200).optional(),
});
export type StockAdjustInput = z.infer<typeof stockAdjustSchema>;
