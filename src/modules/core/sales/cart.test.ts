import { describe, expect, it } from "vitest";
import { addLine, cartTotal, changeOf, chargeLabel, paymentError, quickTenders, setQty } from "./cart";

const corte = { type: "service" as const, id: "corte", name: "Corte", unitPriceGs: 50000, staffId: "ana" };
const pomada = { type: "product" as const, id: "pomada", name: "Pomada", unitPriceGs: 45000, staffId: null };

describe("carrito", () => {
  it("agrupa iguales y suma el total en enteros", () => {
    let lines = addLine([], corte);
    lines = addLine(lines, pomada);
    lines = addLine(lines, pomada);
    expect(lines).toHaveLength(2);
    expect(cartTotal(lines)).toBe(140000);
    expect(cartTotal(setQty(lines, lines[1].key, 0))).toBe(50000);
  });

  it("el mismo servicio de dos barberos son líneas distintas", () => {
    const lines = addLine(addLine([], corte), { ...corte, staffId: "beto" });
    expect(lines).toHaveLength(2);
  });
});

describe("pagos", () => {
  it("valida que sumen el total", () => {
    expect(paymentError(95000, [{ method: "cash", amountGs: 55000, tenderedGs: null }, { method: "transfer", amountGs: 40000, tenderedGs: null }])).toBeNull();
    expect(paymentError(95000, [{ method: "cash", amountGs: 50000, tenderedGs: null }])).toBe("Los pagos no suman el total.");
    expect(paymentError(0, [])).toBe("Agregá al menos un servicio o producto.");
  });

  it("calcula el vuelto y avisa si no alcanza", () => {
    const rows = [{ method: "cash" as const, amountGs: 45000, tenderedGs: 50000 }];
    expect(changeOf(rows)).toBe(5000);
    expect(paymentError(45000, [{ method: "cash", amountGs: 45000, tenderedGs: 40000 }])).toBe("El efectivo recibido no alcanza.");
  });
});

describe("cobro rápido", () => {
  it("sugiere billetes redondeando hacia arriba, sin repetir", () => {
    expect(quickTenders(45_000)).toEqual([50_000, 100_000]);
    expect(quickTenders(35_000)).toEqual([40_000, 50_000, 100_000]);
    expect(quickTenders(100_000)).toEqual([]);
    expect(quickTenders(0)).toEqual([]);
  });

  it("el botón dice el monto y el medio", () => {
    const labels = { cash: "Efectivo", transfer: "Transferencia", qr: "QR", card: "Tarjeta" };
    const fmt = (n: number) => `Gs. ${n}`;
    expect(chargeLabel(50_000, [{ method: "cash", amountGs: 50_000, tenderedGs: null }], labels, fmt)).toBe("Cobrar Gs. 50000 · Efectivo");
    expect(chargeLabel(50_000, [
      { method: "cash", amountGs: 20_000, tenderedGs: null }, { method: "transfer", amountGs: 30_000, tenderedGs: null },
    ], labels, fmt)).toBe("Cobrar Gs. 50000 · Dividido");
  });
});
