import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";

export function CtaClose() {
  return (
    <section className="glod-close" id="planes" aria-labelledby="trial-title">
      <div className="glod-container glod-close-inner">
        <div>
          <p className="glod-eyebrow"><span aria-hidden /> Probalo en tu local</p>
          <h2 id="trial-title">Atendé tus primeros turnos con GLØD</h2>
          <p>Cargá tus servicios, sumá al equipo y usalo en un día normal de trabajo. Cuando termine la prueba, vos decidís si activás un plan.</p>
        </div>
        <div className="glod-close-action">
          <div className="glod-actions">
            <Link href="/empezar" className="glod-button glod-button-primary">Crear cuenta gratis <ArrowUpRight aria-hidden /></Link>
            <Link href="/planes" className="glod-button glod-button-text">Ver planes <ArrowRight aria-hidden /></Link>
          </div>
          <ul className="glod-trial-terms" aria-label="Condiciones de la prueba">
            <li><Check aria-hidden /> 10 días gratis</li>
            <li><Check aria-hidden /> Sin tarjeta</li>
            <li><Check aria-hidden /> Sin cobros automáticos</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
