import { ArrowDownRight } from "lucide-react";
import { ScrollScaleImage } from "@/components/motion/primitives";

const SITUATIONS = [
  {
    label: "Con ticket",
    text: "Tenés el 18 en la mano. ¿Por cuál van? Para enterarte, tenés que quedarte cerca del mostrador.",
  },
  {
    label: "Sin ticket",
    text: "Salís un momento y, al volver, nadie está seguro de quién llegó antes.",
  },
  {
    label: "En el sillón",
    text: "Dos barberos terminan a la vez. ¿A quién le tocaba con Diego y quién quería el primero libre?",
  },
] as const;

export function WaitingProblems() {
  return (
    <section className="glod-waiting" id="el-problema" aria-labelledby="waiting-title">
      <div className="glod-container waiting-layout">
        <ScrollScaleImage
          containerClassName="waiting-scene"
          src="/espera-ticket-barberia.webp"
          alt="Un cliente sostiene el número 018 mientras espera su turno en la barbería."
          fill
          sizes="(max-width: 700px) 94vw, (max-width: 1240px) 45vw, 540px"
        />
        <div className="waiting-copy">
          <header className="waiting-header">
            <p className="glod-eyebrow"><span aria-hidden /> El problema</p>
            <h2 id="waiting-title">¿Quién era <em>el último?</em></h2>
            <p className="waiting-intro">Entra alguien al local. El barbero baja la máquina. Tres personas levantan la vista.</p>
          </header>
          <div className="waiting-detail">
            <dl className="waiting-situations">
              {SITUATIONS.map((item) => (
                <div key={item.label} className="waiting-situation-row">
                  <dt>{item.label}</dt>
                  <dd>{item.text}</dd>
                </div>
              ))}
            </dl>
            <a className="glod-button glod-waiting-link" href="#como-funciona">
              Probá cómo cambia la espera <ArrowDownRight aria-hidden />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
