"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Cta } from "./cta";

const LINKS = [
  { href: "/#como", label: "Cómo funciona" },
  { href: "/#funciones", label: "Funciones" },
  { href: "/#precios", label: "Precios" },
  { href: "/#preguntas", label: "Preguntas" },
] as const;
// En el celular, Precios va primero.
const MOBILE = [LINKS[2], LINKS[0], LINKS[1], LINKS[3]];

export function Logo() {
  return (
    <Link href="/" className="gl-logo" aria-label="Glød, inicio">
      <span className="gl-pole" aria-hidden="true" />
      <span className="d" aria-hidden="true">Glød</span>
    </Link>
  );
}

export function LandingNav() {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    menuRef.current?.querySelector("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); toggleRef.current?.focus(); }
    };
    const mq = window.matchMedia("(min-width: 64rem)");
    const onWide = () => mq.matches && setOpen(false);
    addEventListener("keydown", onKey);
    mq.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = prev;
      removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onWide);
    };
  }, [open]);

  return (
    <header className="gl-nav">
      <div className="gl-wrap gl-nav-in">
        <Logo />
        <nav className="gl-links" aria-label="Principal">
          {LINKS.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/ingresar" className="gl-ingresar">Ingresar</Link>
          <Cta size="sm">Probá gratis</Cta>
          <button
            ref={toggleRef}
            type="button"
            className="gl-icon-btn gl-burger"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={open}
            aria-controls="gl-menu"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X aria-hidden className="size-[22px]" /> : <Menu aria-hidden className="size-[22px]" />}
          </button>
        </div>
      </div>
      {open ? (
        <nav ref={menuRef} id="gl-menu" className="gl-menu" aria-label="Menú">
          {MOBILE.map((l) => (
            <Link key={l.href} href={l.href} className="item d" onClick={() => setOpen(false)}>{l.label}</Link>
          ))}
          <Link href="/ingresar" className="item d" style={{ color: "#7DD3FC" }} onClick={() => setOpen(false)}>Ingresar</Link>
          <Cta className="mt-8">Probá gratis 10 días</Cta>
        </nav>
      ) : null}
    </header>
  );
}
