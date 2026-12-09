"use client";

import { useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import { SectionTag } from "./cta";
import { TitleReveal } from "./motion";

/** #01 El problema: «Sin Glød / Con Glød». Los cuadros giran uno tras otro. */
export function ProblemFlip() {
  const [fixed, setFixed] = useState(false);
  const touched = useRef(false);
  const ref = useRef<HTMLUListElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });

  // Una sola vez: al verlos un momento, se dan vuelta solos (si nadie tocó el interruptor).
  useEffect(() => {
    if (!inView) return;
    const t = setTimeout(() => { if (!touched.current) setFixed(true); }, 1400);
    return () => clearTimeout(t);
  }, [inView]);

  const pick = (v: boolean) => { touched.current = true; setFixed(v); };

  return (
    <section className="gl-sec" aria-labelledby="p1-title">
      <div className="gl-wrap flex flex-col gap-7">
        <div className="gl-p1h">
          <div className="flex flex-col gap-3">
            <SectionTag n="01">El problema</SectionTag>
            <TitleReveal id="p1-title" className="gl-h2 d" text="¿Quién era el último?" />
            <p className="gl-body">Fila, cobro, registro y caja. Hoy todo depende de la memoria.</p>
          </div>
          <div className="gl-seg" role="group" aria-label="Comparar">
            <button type="button" aria-pressed={!fixed} onClick={() => pick(false)}>Sin Glød</button>
            <button type="button" aria-pressed={fixed} onClick={() => pick(true)}>Con Glød</button>
          </div>
        </div>
        <ul ref={ref} className="gl-flip" data-on={fixed ? "" : undefined}>
          {TILES.map((t, i) => (
            <li key={t.label} className="gl-tile" style={{ "--i": i } as React.CSSProperties}>
              <div className="gl-inner">
                <div className="gl-face gl-sin" aria-hidden={fixed}>
                  {t.sin}
                  <p className="lb">{t.label}</p>
                </div>
                <div className="gl-face gl-con" aria-hidden={!fixed}>
                  {t.con}
                  <p className="lb">{t.label}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const TILES = [
  {
    label: "Quién sigue",
    sin: <div className="gl-paper gl-p-nb"><p className="hw"><span className="gl-x">15 Ana</span><br />16 ¿Carlos?<br /><span className="gl-red">17 se coló</span></p></div>,
    con: <div><p className="d text-[64px] leading-none">#18</p><p className="hint">Sillón 2 · en la tele</p></div>,
  },
  {
    label: "Cobrar",
    sin: <div className="gl-paper gl-p-tape"><p className="hw">50.000<br />+ 60.000<br />= <span className="gl-red">¿¿??</span></p></div>,
    con: <div><p className="d gl-bn">Gs. 145.000</p><p className="hint">Cobrado en 2 toques</p></div>,
  },
  {
    label: "Registrar",
    sin: <div className="gl-paper gl-p-post"><p className="hw">¿Corte o<br />degradado?<br /><span className="gl-red">¿Quién fue?</span></p></div>,
    con: <div><p className="d gl-bn">Degradado</p><p className="hint">Diego · anotado solo</p></div>,
  },
  {
    label: "Cerrar caja",
    sin: <div className="gl-paper gl-p-crum"><p className="hw" style={{ color: "#475569" }}>Caja hoy:</p><p className="d gl-bn gl-circ">−Gs. 35.000</p></div>,
    con: <div><p className="text-[15px] font-semibold text-on-blue-muted">Diferencia</p><p className="d gl-bn2" style={{ color: "#4ADE80" }}>Gs. 0</p></div>,
  },
];
