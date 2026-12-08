"use client";

import { m, useReducedMotion } from "motion/react";
import { EASE } from "./motion";

export function RingArc({ value = 0.72 }: { value?: number }) {
  const reduced = useReducedMotion();
  return (
    <m.circle
      data-reveal=""
      cx="56" cy="56" r="50" fill="none" stroke="#1D4ED8" strokeWidth="12" strokeLinecap="round"
      initial={{ pathLength: reduced ? value : 0 }}
      whileInView={{ pathLength: value }}
      viewport={{ once: true }}
      transition={{ duration: 1.1, ease: EASE, delay: 0.2 }}
    />
  );
}
