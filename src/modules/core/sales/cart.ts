import type { CartLine, PaymentRow } from "./types";

export const lineKey = (type: string, id: string, staffId: string | null) => `${type}:${id}:${staffId ?? "-"}`;

export function cartTotal(lines: CartLine[]): number {
  return lines.reduce((n, l) => n + l.unitPriceGs * l.qty, 0);
}

/** Suma una unidad (agrupa iguales). */
export function addLine(lines: CartLine[], line: Omit<CartLine, "key" | "qty">): CartLine[] {
  const key = lineKey(line.type, line.id, line.staffId);
  const existing = lines.find((l) => l.key === key);
  if (existing) return lines.map((l) => (l.key === key ? { ...l, qty: Math.min(99, l.qty + 1) } : l));
  return [...lines, { ...line, key, qty: 1 }];
}

export function setQty(lines: CartLine[], key: string, qty: number): CartLine[] {
  return qty <= 0 ? lines.filter((l) => l.key !== key) : lines.map((l) => (l.key === key ? { ...l, qty: Math.min(99, qty) } : l));
}

/** Errores del pago antes de mandar (la base valida lo mismo). null = válido. */
export function paymentError(total: number, rows: PaymentRow[]): string | null {
  if (total <= 0) return "Agregá al menos un servicio o producto.";
  if (rows.some((r) => !r.amountGs || r.amountGs <= 0)) return "Cada pago tiene que ser mayor a cero.";
  const paid = rows.reduce((n, r) => n + (r.amountGs ?? 0), 0);
  if (paid !== total) return "Los pagos no suman el total.";
  if (rows.some((r) => r.method === "cash" && r.tenderedGs !== null && r.tenderedGs < (r.amountGs ?? 0))) {
    return "El efectivo recibido no alcanza.";
  }
  return null;
}

export function changeOf(rows: PaymentRow[]): number {
  return rows.reduce((n, r) => n + (r.method === "cash" && r.tenderedGs !== null ? Math.max(0, r.tenderedGs - (r.amountGs ?? 0)) : 0), 0);
}
