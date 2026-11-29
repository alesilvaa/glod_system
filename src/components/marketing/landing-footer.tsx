import Link from "next/link";
import { GlodMark } from "@/components/layout/glod-mark";
import { ManageopyCredit } from "./manageopy-credit";

export function LandingFooter() {
  return (
    <footer className="glod-footer">
      <div className="glod-container glod-footer-inner">
        <div>
          <Link href="/" aria-label="GLØD, inicio" className="glod-wordmark"><GlodMark /></Link>
          <ManageopyCredit />
        </div>
        <nav aria-label="Enlaces del pie de página">
          <Link href="/#plataforma">Plataforma</Link>
          <Link href="/#como-funciona">Turnos y QR</Link>
          <Link href="/planes">Planes y precios</Link>
        </nav>
      </div>
    </footer>
  );
}
