"use client";

import { useRef, type ReactNode } from "react";
import Image, { type ImageProps } from "next/image";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform, type HTMLMotionProps } from "motion/react";
import { formatGs } from "@/lib/money";

export const GLOD_EASE = [0.22, 1, 0.36, 1] as const;
export const GLOD_SPRING = { type: "spring", stiffness: 480, damping: 38, mass: 0.75 } as const;

type RevealProps = HTMLMotionProps<"div"> & {
  delay?: number;
  y?: number;
  duration?: number;
  children: ReactNode;
};

/** Entrada limpia desde la línea base sin desplazamiento exagerado. */
export function MaskReveal({
  delay = 0,
  y = 10,
  duration = 0.42,
  children,
  ...props
}: RevealProps) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : duration, delay: reduced ? 0 : delay, ease: GLOD_EASE }}
      {...props}
    >
      {children}
    </motion.div>
  );
}

/** Aparición sobria en viewport (solo para bloques estructurales, sin abusar). */
export function SoftReveal({
  delay = 0,
  y = 12,
  duration = 0.44,
  children,
  ...props
}: RevealProps) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: reduced ? 0 : duration, delay: reduced ? 0 : delay, ease: GLOD_EASE }}
      {...props}
    >
      {children}
    </motion.div>
  );
}

/**
 * Odómetro tabular para montos en guaraníes: cada dígito que cambia desliza verticalmente
 * manteniendo la cadena exacta en el DOM para accesibilidad y tests.
 */
export function RollingGs({ value, className }: { value: number; className?: string }) {
  const reduced = useReducedMotion();
  const formatted = formatGs(value);

  if (reduced) {
    return <span className={className}>{formatted}</span>;
  }

  return (
    <span className={className} style={{ fontVariantNumeric: "tabular-nums" }}>
      {[...formatted].map((char, index) => {
        const isDigit = char >= "0" && char <= "9";
        if (!isDigit) {
          return <span key={`sep-${index}`}>{char}</span>;
        }
        return (
          <span
            key={`slot-${index}`}
            style={{
              display: "inline-block",
              position: "relative",
              overflow: "hidden",
              verticalAlign: "bottom",
              lineHeight: "inherit",
            }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={char}
                initial={{ y: "65%", opacity: 0 }}
                animate={{ y: "0%", opacity: 1 }}
                exit={{ y: "-65%", opacity: 0 }}
                transition={{ duration: 0.24, ease: GLOD_EASE }}
                style={{ display: "inline-block" }}
              >
                {char}
              </motion.span>
            </AnimatePresence>
          </span>
        );
      })}
    </span>
  );
}

/** Checkmark SVG con trazo continuo animado (pathLength 0 -> 1). */
export function DrawCheck({ className = "size-4", strokeWidth = 2.2 }: { className?: string; strokeWidth?: number }) {
  const reduced = useReducedMotion();
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <motion.path
        d="M3.25 8.5L6.5 11.75L12.75 4.5"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: reduced ? 0 : 0.3, ease: GLOD_EASE }}
      />
    </svg>
  );
}

/**
 * Fotografía limpia con profundidad sutil ligada al scroll (escala 1.06 -> 1.00).
 * Sin overlays ni textos encima: deja respirar la imagen.
 */
export function ScrollScaleImage({
  containerClassName,
  className,
  alt,
  ...imageProps
}: ImageProps & { containerClassName?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const scale = useTransform(scrollYProgress, [0, 1], [1.06, 1]);

  return (
    <div ref={ref} className={containerClassName}>
      <motion.div
        style={reduced ? undefined : { scale }}
        className="relative h-full w-full will-change-transform"
      >
        <Image alt={alt} className={className} {...imageProps} />
      </motion.div>
    </div>
  );
}
