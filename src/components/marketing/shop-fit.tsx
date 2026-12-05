"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GLOD_EASE, GLOD_SPRING } from "@/components/motion/primitives";
import { VISIT } from "./demo-tour";

const MODES = [
  { label: "Mostrador", title: "Para quien pide su número al llegar.", description: "Anotás el nombre desde el mostrador. Si el cliente quiere el número en papel, imprimís su ticket.", sources: ["Mostrador", "Mostrador"] },
  { label: "Por QR", title: "Para quien prefiere hacerlo desde el celular.", description: "Dejás el QR en la puerta o en la TV. El cliente lo escanea, pone su nombre y elige con quién atenderse.", sources: ["QR", "QR"] },
  { label: "Ambos", title: "Dos formas de llegar. Una sola fila.", description: "Una persona pide un ticket en el mostrador y otra escanea el QR. Las dos quedan en orden de llegada y pueden elegir barbero.", sources: ["Mostrador", "QR"] },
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
            {MODES.map(({ label }, index) => {
              const selected = active === index;
              return (
                <button
                  type="button"
                  key={label}
                  aria-pressed={selected}
                  aria-controls="fit-example"
                  onClick={() => setActive(index)}
                  className="fit-mode-btn"
                >
                  {selected ? (
                    <motion.span
                      layoutId="shop-fit-pill"
                      className="fit-mode-pill"
                      transition={GLOD_SPRING}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="fit-mode-label">{label}</span>
                </button>
              );
            })}
          </div>
          <div className="fit-descriptions" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={mode.label}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: GLOD_EASE }}
              >
                <h3>{mode.title}</h3>
                <p>{mode.description}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <div className="fit-example" id="fit-example" aria-label={`Ejemplo con ${mode.label}`}>
          <div className="fit-objects" aria-hidden="true">
            <AnimatePresence mode="popLayout" initial={false}>
              {active !== 1 ? (
                <motion.div
                  key="ticket"
                  layout
                  className="fit-ticket"
                  initial={{ opacity: 0, scale: 0.9, y: 10, rotate: -12 }}
                  animate={{ opacity: 1, scale: 1, y: 0, rotate: -7 }}
                  exit={{ opacity: 0, scale: 0.88, y: 8 }}
                  transition={GLOD_SPRING}
                >
                  <span>Barbería Central</span>
                  <strong>#{VISIT.no}</strong>
                  <small>{VISIT.name} · Mostrador</small>
                </motion.div>
              ) : null}
              {active !== 0 ? (
                <motion.div
                  key="qr-sign"
                  layout
                  className="fit-sign"
                  initial={{ opacity: 0, scale: 0.9, y: 10, rotate: 9 }}
                  animate={{ opacity: 1, scale: 1, y: 0, rotate: 5 }}
                  exit={{ opacity: 0, scale: 0.88, y: 8 }}
                  transition={GLOD_SPRING}
                >
                  <b>Sacá tu número</b>
                  <div dangerouslySetInnerHTML={{ __html: qrSvg }} />
                  <small>QR de demostración</small>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
          <div className="fit-queue">
            <div className="fit-queue-title">
              <strong>En espera</strong>
              <span>Orden de llegada</span>
            </div>
            <ol aria-live="polite">
              {[VISIT.name, "Lucía"].map((name, index) => (
                <li key={name}>
                  <b>#{VISIT.no + index}</b>
                  <strong>{name}</strong>
                  <motion.span
                    key={`${name}-${mode.sources[index]}`}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, ease: GLOD_EASE }}
                    className="fit-queue-source"
                  >
                    {mode.sources[index]}
                  </motion.span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
