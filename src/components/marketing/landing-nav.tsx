"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { GlodMark } from "@/components/layout/glod-mark";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Navbar sticky para las páginas de marketing. Transparente arriba, sólida al scroll. */
export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 32);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 flex items-center justify-between px-4 py-3 transition-colors duration-200 lg:px-8",
        scrolled ? "bg-app-bg-elevated/95 backdrop-blur-md" : "bg-transparent",
      )}
    >
      <Link href="/" aria-label="Inicio">
        <GlodMark />
      </Link>

      {/* Desktop */}
      <nav className="hidden items-center gap-6 md:flex">
        <Link href="/planes" className="text-label-lg text-on-blue-muted transition-colors hover:text-on-app-bg">
          Planes
        </Link>
        <Link href="/ingresar" className="text-label-lg text-on-blue-muted transition-colors hover:text-on-app-bg">
          Ingresar
        </Link>
        <Link
          href="/empezar"
          className={cn(buttonVariants({ size: "touch" }), "bg-surface text-primary hover:bg-surface-tint")}
        >
          Empezar gratis
        </Link>
      </nav>

      {/* Mobile toggle */}
      <div className="flex items-center gap-3 md:hidden">
        <Link
          href="/empezar"
          className={cn(buttonVariants({ size: "touch" }), "bg-surface text-primary hover:bg-surface-tint")}
        >
          Empezar gratis
        </Link>
        <button
          type="button"
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex size-12 items-center justify-center rounded-xl text-on-app-bg"
        >
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </div>

      {/* Mobile sheet */}
      {open ? (
        <nav className="absolute inset-x-0 top-full flex flex-col gap-1 border-t border-app-border bg-app-bg-elevated p-4 md:hidden">
          <Link
            href="/planes"
            onClick={() => setOpen(false)}
            className="flex h-12 items-center rounded-xl px-4 text-body-lg hover:bg-app-bg"
          >
            Planes
          </Link>
          <Link
            href="/ingresar"
            onClick={() => setOpen(false)}
            className="flex h-12 items-center rounded-xl px-4 text-body-lg hover:bg-app-bg"
          >
            Ingresar
          </Link>
        </nav>
      ) : null}
    </header>
  );
}
