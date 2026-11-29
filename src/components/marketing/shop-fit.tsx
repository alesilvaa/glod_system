"use client";

import { useState } from "react";
import { VISIT } from "./demo-tour";
import { Layers, Printer, QrCode } from "lucide-react";

const MODES = [
  { label: "Mostrador", icon: Printer, title: "Para quien pide su número al llegar.", description: "Anotás el nombre desde el mostrador. Si el cliente quiere el número en papel, imprimís su ticket.", sources: ["Mostrador", "Mostrador"] },
  { label: "Por QR", icon: QrCode, title: "Para quien prefiere hacerlo desde el celular.", description: "Dejás el QR en la puerta o en la TV. El cliente lo escanea, pone su nombre y elige con quién atenderse.", sources: ["QR", "QR"] },
  { label: "Ambos", icon: Layers, title: "Dos formas de llegar. Una sola fila.", description: "Una persona pide un ticket en el mostrador y otra escanea el QR. Las dos quedan en orden de llegada y pueden elegir barbero.", sources: ["Mostrador", "QR"] },
] as const;

export function ShopFit({ qrSvg }: { qrSvg: string }) {
  const [active, setActive] = useState(2);
  const mode = MODES[active];
  return (
    <section className="glod-shop-fit" id="a-tu-medida" aria-labelledby="fit-title">
      <div className="glod-container fit-layout">
        <div className="fit-copy">
          <p className="glod-eyebrow"><span aria-hidden /> A tu medida</p>
          <h2 id="fit-title">Tu mostrador, <br /><em>tus reglas.</em></h2>
          <p>Vos definís los servicios, los precios y cuánto dura cada corte. Elegí cómo entran tus clientes a la fila.</p>
          <div className="fit-modes" role="group" aria-label="Forma de recibir turnos">
            {MODES.map(({ label, icon: Icon }, index) => (
              <button type="button" key={label} aria-pressed={active === index} aria-controls="fit-example" onClick={() => setActive(index)}><Icon aria-hidden />{label}</button>
            ))}
          </div>
          <div className="fit-descriptions" aria-live="polite">
            {MODES.map(({ title, description }, index) => <div key={title} data-active={active === index} inert={active !== index}>
              <h3>{title}</h3><p>{description}</p>
            </div>)}
          </div>
        </div>
        <div className="fit-example" id="fit-example" aria-label={`Ejemplo con ${mode.label}`}>
          <div className="fit-objects" aria-hidden="true">
            {active !== 1 && <div className="fit-ticket">
              <span>Barbería Central</span><strong>#{VISIT.no}</strong><small>{VISIT.name} · Mostrador</small>
            </div>}
            {active !== 0 && <div className="fit-sign">
              <b>Sacá tu número</b><div dangerouslySetInnerHTML={{ __html: qrSvg }} /><small>QR de demostración</small>
            </div>}
          </div>
          <div className="fit-queue">
            <div className="fit-queue-title"><strong>En espera</strong><span>Orden de llegada</span></div>
            <ol aria-live="polite">
              {[VISIT.name, "Lucía"].map((name, index) => <li key={name}>
                <b>#{VISIT.no + index}</b><strong>{name}</strong><span>{mode.sources[index]}</span>
              </li>)}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
