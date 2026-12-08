import { Check, MessageCircle } from "lucide-react";
import { SUPPORT, supportWhatsAppUrl } from "@/config/contact";

/** Confianza: solo datos reales (sin cifras ni testimonios inventados). */
export function TrustStrip() {
  return (
    <section className="gl-trust" aria-label="Por qué confiar">
      <ul className="gl-wrap">
        <li><Check aria-hidden className="size-5 text-primary" strokeWidth={1.75} />Hecho en Paraguay</li>
        <li><Check aria-hidden className="size-5 text-primary" strokeWidth={1.75} />Precios en guaraníes</li>
        <li>
          <a href={supportWhatsAppUrl("Hola, quiero saber más de Glød.")} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden className="size-5 text-primary" strokeWidth={1.75} />
            Soporte por WhatsApp<span className="sr-only"> ({SUPPORT.whatsappLabel}, se abre en otra pestaña)</span>
          </a>
        </li>
      </ul>
    </section>
  );
}
