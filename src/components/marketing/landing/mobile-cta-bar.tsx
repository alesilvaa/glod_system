"use client";

import { useEffect, useState } from "react";
import { Cta } from "./cta";

/** Celular: «Probá gratis 10 días» fijo abajo desde que el hero sale de pantalla hasta el cierre. */
export function MobileCtaBar() {
  const [pastHero, setPastHero] = useState(false);
  const [atClose, setAtClose] = useState(false);
  useEffect(() => {
    const hero = document.querySelector(".gl-hero");
    const close = document.querySelector("[data-gl-close]");
    const footer = document.querySelector(".gl-footer");
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === hero) setPastHero(!e.isIntersecting && e.boundingClientRect.top < 0);
        else setAtClose((prev) => (e.isIntersecting ? true : e.boundingClientRect.top > 0 ? false : prev));
      }
    });
    for (const el of [hero, close, footer]) if (el) io.observe(el);
    return () => io.disconnect();
  }, []);
  const show = pastHero && !atClose;
  return (
    <div className="gl-sbar" data-show={show ? "" : undefined} aria-hidden={!show} inert={!show}>
      <Cta>Probá gratis 10 días</Cta>
    </div>
  );
}
