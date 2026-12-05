"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { GlodMark } from "@/components/layout/glod-mark";
import { GLOD_EASE } from "@/components/motion/primitives";

const NAV_LINKS = [
  { href: "/#plataforma", label: "Plataforma" },
  { href: "/#como-funciona", label: "Turnos y QR" },
  { href: "/planes", label: "Planes" },
] as const;

export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="glod-header" data-scrolled={scrolled}>
      <div className="glod-container glod-header-inner">
        <Link href="/" aria-label="GLØD, inicio" className="glod-wordmark">
          <GlodMark />
        </Link>
        <nav aria-label="Producto" className="glod-header-links">
          {NAV_LINKS.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="glod-header-actions">
          <Link href="/ingresar" className="glod-login">
            Ingresar
          </Link>
          <Link href="/empezar" className="glod-button glod-button-outline">
            Probá gratis <ArrowUpRight aria-hidden />
          </Link>
          <button
            type="button"
            className="glod-mobile-toggle"
            aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={menuOpen}
            aria-controls="glod-mobile-menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen ? (
          <motion.nav
            id="glod-mobile-menu"
            aria-label="Navegación móvil"
            className="glod-mobile-drawer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: GLOD_EASE }}
          >
            <div className="glod-container glod-mobile-drawer-inner">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </Link>
              ))}
              <div className="glod-mobile-drawer-cta">
                <Link
                  href="/empezar"
                  className="glod-button glod-button-primary"
                  onClick={() => setMenuOpen(false)}
                >
                  Probá gratis 10 días <ArrowUpRight aria-hidden />
                </Link>
              </div>
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
