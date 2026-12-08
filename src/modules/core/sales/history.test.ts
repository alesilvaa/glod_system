import { describe, expect, it } from "vitest";
import { changeGiven, filterSales, NO_FILTERS, staffInSales, summarizeSales, type Sale } from "./history";

const sale = (id: string, over: Partial<Sale> = {}): Sale => ({
  id, created_at: "2026-11-28T15:00:00Z", total_gs: 50_000, status: "completed", ticket_no: null, customer_name: null, source: null,
  charged_by: "Caja", cash_label: null, cash_open: true, voided_at: null, voided_by: null, void_reason: null,
  items: [{ id: `${id}-i`, type: "service", name: "Corte", qty: 1, unit_price_gs: 50_000, total_gs: 50_000, staff_id: "gus", staff: "Gustavo" }],
  payments: [{ id: `${id}-p`, method: "cash", amount_gs: 50_000, tendered_gs: null }],
  ...over,
});

const mixed = sale("b", {
  total_gs: 95_001,
  items: [{ id: "b1", type: "service", name: "Corte", qty: 1, unit_price_gs: 95_001, total_gs: 95_001, staff_id: "and", staff: "Andrés" }],
  payments: [
    { id: "b2", method: "cash", amount_gs: 55_000, tendered_gs: 60_000 },
    { id: "b3", method: "qr", amount_gs: 40_001, tendered_gs: null },
  ],
});
const voided = sale("c", { status: "voided", void_reason: "Duplicada" });
const all = [sale("a"), mixed, voided];
const ids = (list: Sale[]) => list.map((s) => s.id);

describe("historial de ventas", () => {
  it("los totales no cuentan las anuladas y el promedio es un entero", () => {
    expect(summarizeSales(all)).toEqual({ count: 2, total: 145_001, average: 72_501, voided: 1 });
    expect(summarizeSales([voided])).toEqual({ count: 0, total: 0, average: null, voided: 1 });
  });

  it("filtra por barbero, medio de pago (también dividido) y estado, combinados", () => {
    expect(ids(filterSales(all, NO_FILTERS))).toEqual(["a", "b", "c"]);
    expect(ids(filterSales(all, { ...NO_FILTERS, staffId: "gus" }))).toEqual(["a", "c"]);
    expect(ids(filterSales(all, { ...NO_FILTERS, method: "qr" }))).toEqual(["b"]);
    expect(ids(filterSales(all, { staffId: "gus", method: "cash", status: "completed" }))).toEqual(["a"]);
  });

  it("lista cada barbero una vez y calcula el vuelto", () => {
    expect(staffInSales(all).map((s) => s.name)).toEqual(["Andrés", "Gustavo"]);
    expect(changeGiven(mixed)).toBe(5_000);
    expect(changeGiven(all[0])).toBe(0);
  });
});
