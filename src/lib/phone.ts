/**
 * Celulares guardados normalizados (595981111222, igual que private.normalize_phone en la base).
 * Para mostrar: "0981 111 222". Para WhatsApp: wa.me/595981111222.
 */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("595") && d.length === 12) return `0${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9)}`;
  if (d.startsWith("595") && d.length === 11) return `0${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8)}`;
  return d.length > 10 ? `+${d}` : d;
}

export function whatsappLink(phone: string, text?: string): string {
  const d = phone.replace(/\D/g, "");
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
