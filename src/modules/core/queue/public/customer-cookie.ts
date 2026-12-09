/** Nombre y celular del cliente en SU celular, para no volver a escribirlos la próxima vez. */
export const CUSTOMER_COOKIE = "glod_cliente";
export type RememberedCustomer = { name: string; phone: string };

export function readRememberedCustomer(value: string | undefined): RememberedCustomer | null {
  if (!value) return null;
  try {
    const v = JSON.parse(value) as Partial<RememberedCustomer>;
    return typeof v.name === "string" && v.name.trim() ? { name: v.name.slice(0, 40), phone: typeof v.phone === "string" ? v.phone.slice(0, 20) : "" } : null;
  } catch {
    return null;
  }
}
