/** Contacto público de Glød (portada y pie). */
export const SUPPORT = {
  /** WhatsApp de soporte, formato internacional sin "+". */
  whatsapp: "595986931576",
  whatsappLabel: "+595 986 931576",
} as const;

export const supportWhatsAppUrl = (text?: string) =>
  `https://wa.me/${SUPPORT.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
