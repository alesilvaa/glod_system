export const PAYMENT_METHODS = ["cash", "transfer", "qr", "card"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: "Efectivo",
  transfer: "Transferencia",
  qr: "QR",
  card: "Tarjeta",
};
