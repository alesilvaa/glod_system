/**
 * Dinero en guaraníes (PYG): siempre enteros, sin decimales.
 * En la base es `bigint`; en TS llega como number (seguro hasta 9.007 billones de Gs.).
 * Formatear SOLO en la UI con formatGs().
 */
export type Gs = number;

/** 50000 → "Gs. 50.000" · -15000 → "-Gs. 15.000" */
export function formatGs(amount: Gs | bigint): string {
  const value = typeof amount === "bigint" ? amount : BigInt(assertGs(amount));
  const negative = value < BigInt(0);
  const abs = negative ? -value : value;
  // Separador de miles "." de forma determinista (no depende del ICU del runtime).
  const grouped = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}Gs. ${grouped}`;
}

/** Valida que un monto sea un entero seguro (nunca floats). */
export function assertGs(amount: number): Gs {
  if (!Number.isSafeInteger(amount)) {
    throw new RangeError(`Monto en guaraníes inválido: ${amount}`);
  }
  return amount;
}

/** Comisión redondeada al guaraní: commissionGs(50000, 40) → 20000. */
export function commissionGs(amount: Gs, pct: number): Gs {
  return Math.round((assertGs(amount) * pct) / 100);
}

/** Interpreta lo que el usuario tipeó ("50.000", "Gs 50000") como entero. */
export function parseGs(input: string): Gs | null {
  const digits = input.replace(/[^\d-]/g, "");
  if (!/^-?\d+$/.test(digits)) return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}
