import { Check, Monitor, Smartphone } from "lucide-react";
import "./hero-ticket.css";

/** El mismo llamado visto por el cliente y por la sala. */
export function HeroTicket() {
  return (
    <figure className="landing-hero-figure">
      <div className="landing-hero-scene" aria-hidden="true">
        <div className="landing-hero-tv">
          <div className="landing-hero-tv-header">
            <span><Monitor /> Pantalla del local</span>
            <span className="landing-hero-live">En vivo</span>
          </div>
          <div className="landing-hero-tv-body">
            <div className="landing-hero-now">
              <span>Ahora llamando</span>
              <strong className="num">#07</strong>
              <span className="landing-hero-chair">Sillón 2 · Marcos</span>
            </div>
            <div className="landing-hero-next">
              <span>Próximos</span>
              <div><b className="num">#08</b> Ana</div>
              <div><b className="num">#09</b> Julio</div>
            </div>
          </div>
        </div>
        <div className="landing-hero-phone">
          <div className="landing-hero-phone-header"><Smartphone /> Tu celular</div>
          <div className="landing-hero-phone-body">
            <span className="landing-hero-phone-status"><Check /> ¡Te toca!</span>
            <strong className="num">#07</strong>
            <span>Pasá al sillón 2</span>
          </div>
        </div>
        <span className="landing-hero-scene-label">Vista de ejemplo</span>
      </div>
      <figcaption className="sr-only">
        El turno 07 aparece en la pantalla del local y en el celular. En las dos vistas indica que es hora de pasar al sillón 2.
      </figcaption>
    </figure>
  );
}
