"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LazyMotion, m, useInView, useReducedMotion } from "motion/react";

/** Curva y tiempos de la portada (prompt: 400–700 ms, cubic-bezier(0.2, 0, 0, 1)). */
export const EASE = [0.2, 0, 0, 1] as const;

const loadFeatures = () => import("./motion-features").then((r) => r.default);

/** LazyMotion + m: las animaciones DOM se descargan después del primer dibujo. */
export function MotionRoot({ children }: { children: ReactNode }) {
  return <LazyMotion features={loadFeatures} strict>{children}</LazyMotion>;
}

/**
 * Sube 24 px y aparece al entrar en pantalla, una sola vez. `index` escalona 60 ms.
 * Sin JavaScript se ve igual (el layout agrega un <noscript> que anula el estado inicial).
 */
export function Reveal({ children, index = 0, className, as = "div" }: {
  children: ReactNode; index?: number; className?: string; as?: "div" | "li" | "article";
}) {
  const reduced = useReducedMotion();
  const Comp = as === "li" ? m.li : as === "article" ? m.article : m.div;
  return (
    <Comp
      data-reveal=""
      className={className}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: reduced ? 0.3 : 0.55, ease: EASE, delay: reduced ? 0 : index * 0.06 }}
    >
      {children}
    </Comp>
  );
}

/** Título de sección: cada palabra sube desde una máscara (se lee como línea por línea). */
export function TitleReveal({ text, className, id }: { text: string; className?: string; id?: string }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLHeadingElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const words = text.split(" ");
  return (
    <h2 ref={ref} id={id} className={className} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} aria-hidden="true">
          <span className="gl-w">
            <m.span
              data-reveal=""
              style={{ display: "inline-block" }}
              initial={reduced ? { opacity: 0 } : { y: "105%" }}
              animate={inView ? (reduced ? { opacity: 1 } : { y: 0 }) : undefined}
              transition={{ duration: 0.55, ease: EASE, delay: reduced ? 0 : i * 0.04 }}
            >
              {/* La marca va siempre «Glød», aunque el título esté en mayúsculas. */}
              {w.startsWith("Glød") ? <span className="gl-wordmark">{w}</span> : w}
            </m.span>
          </span>
          {i < words.length - 1 ? " " : null}
        </span>
      ))}
    </h2>
  );
}

/**
 * Número que rueda hasta su valor al entrar en pantalla (una vez).
 * El servidor ya manda el valor final: sin JavaScript o con movimiento reducido no cambia nada.
 */
const FORMATS = {
  /** 199000 → "199.000" */
  thousands: (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "."),
  pct: (n: number) => `${n}%`,
  pad2: (n: number) => String(n).padStart(2, "0"),
};

export function CountUp({ value, format: kind, duration = 0.7, className }: {
  value: number; format: keyof typeof FORMATS; duration?: number; className?: string;
}) {
  const format = FORMATS[kind];
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const [shown, setShown] = useState(value);
  const armed = useRef(false);

  useEffect(() => {
    // Si al montar todavía no se ve, lo bajamos a 0 (fuera de pantalla no hay salto visible).
    const el = ref.current;
    if (reduced || !el) return;
    const r = el.getBoundingClientRect();
    if (r.top > window.innerHeight || r.bottom < 0) {
      armed.current = true;
      setShown(0); // arranque fuera de pantalla: no hay salto visible
    }
  }, [reduced]);

  useEffect(() => {
    if (!inView || !armed.current) return;
    armed.current = false;
    // Tween con requestAnimationFrame (sin cargar el motor de animación completo).
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / (duration * 1000));
      setShown(Math.round(value * (1 - Math.pow(1 - t, 4))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, value, duration]);

  return (
    <span ref={ref} className={className}>
      <span className="sr-only">{format(value)}</span>
      <span aria-hidden="true">{format(shown)}</span>
    </span>
  );
}

/** Crece (scaleX o scaleY) hasta su tamaño al entrar en pantalla, una vez. */
export function Grow({ axis = "x", className, style, delay = 0 }: {
  axis?: "x" | "y"; className?: string; style?: React.CSSProperties; delay?: number;
}) {
  const reduced = useReducedMotion();
  const from = axis === "x" ? { scaleX: 0 } : { scaleY: 0 };
  const to = axis === "x" ? { scaleX: 1 } : { scaleY: 1 };
  return (
    <m.i
      data-reveal=""
      className={className}
      style={style}
      initial={reduced ? false : from}
      whileInView={to}
      viewport={{ once: true }}
      transition={{ duration: 0.7, ease: EASE, delay }}
    />
  );
}

/** Línea que se dibuja con el scroll (pasos de «Así funciona»). CSS scroll-driven: sin JavaScript. */
export function ScrollLine({ className }: { className?: string }) {
  return <div aria-hidden="true" className={className} />;
}

/** Franja del poste con parallax suave (CSS scroll-driven, solo escritorio y sin movimiento reducido). */
export function PoleSeparator() {
  return (
    <div className="gl-pole-sep" aria-hidden="true">
      <div className="gl-pole" />
    </div>
  );
}
