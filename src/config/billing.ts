/**
 * Datos de cobro manual (transferencia). Al inicio se cobra a mano (docs/architecture.md §8).
 * TODO(dueño de Glød): completar con los datos reales antes de lanzar.
 */
export const BILLING = {
  bank: "Banco (a completar)",
  accountHolder: "Titular (a completar)",
  accountNumber: "Nº de cuenta (a completar)",
  ruc: "RUC (a completar)",
  /** Número de WhatsApp para mandar el comprobante, formato internacional sin "+". */
  whatsapp: "595000000000",
} as const;
