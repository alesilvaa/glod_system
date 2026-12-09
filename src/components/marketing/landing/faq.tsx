import { SectionTag } from "./cta";
import { TitleReveal } from "./motion";

export const FAQ = [
  { q: "¿Qué puedo manejar con Glød?", a: "La fila, el cobro, la caja y los reportes del día. Con el plan Pro, también comisiones, stock y metas." },
  { q: "¿Mis clientes tienen que bajar una app?", a: "No. Escanean el QR de la puerta y siguen su turno desde el navegador del celular." },
  { q: "¿Cómo muestro los turnos en la tele?", a: "Abrís el enlace de la pantalla en cualquier tele con navegador. Se actualiza sola." },
  { q: "¿Qué necesito instalar?", a: "Nada. Funciona en el celular, la tablet o la compu que ya tenés." },
  { q: "¿Qué pasa al terminar los 10 días?", a: "Elegís un plan para seguir. Si no, tu cuenta queda en modo solo lectura y no se cobra nada." },
  { q: "¿Cómo pago?", a: "Por transferencia, en efectivo o con tarjeta." },
] as const;

/** #06 Preguntas, con <details>: funciona sin JavaScript. */
export function Faq() {
  const half = Math.ceil(FAQ.length / 2);
  return (
    <section id="preguntas" className="gl-sec gl-tint gl-faq" aria-labelledby="preguntas-title">
      <div className="gl-wrap flex flex-col gap-6">
        <SectionTag n="06">Preguntas</SectionTag>
        <TitleReveal id="preguntas-title" className="gl-h2 d" text="Lo que más nos preguntan." />
        <div className="cols">
          {[FAQ.slice(0, half), FAQ.slice(half)].map((col, c) => (
            <div key={c}>
              {col.map(({ q, a }) => (
                <details key={q}>
                  <summary>{q}<span className="pl" aria-hidden="true">+</span></summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
