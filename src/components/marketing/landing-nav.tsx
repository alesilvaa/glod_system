import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { GlodMark } from "@/components/layout/glod-mark";

export function LandingNav() {
  return (
    <header className="glod-header">
      <div className="glod-container glod-header-inner">
        <Link href="/" aria-label="GLØD, inicio" className="glod-wordmark"><GlodMark /></Link>
        <nav aria-label="Producto" className="glod-header-links">
          <Link href="/#plataforma">Plataforma</Link>
          <Link href="/#como-funciona">Turnos y QR</Link>
          <Link href="/planes">Planes</Link>
        </nav>
        <div className="glod-header-actions">
          <Link href="/ingresar" className="glod-login">Ingresar</Link>
          <Link href="/empezar" className="glod-button glod-button-outline">Probá gratis <ArrowUpRight aria-hidden /></Link>
        </div>
      </div>
    </header>
  );
}
