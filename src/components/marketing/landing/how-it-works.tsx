import { Cta, SectionTag } from "./cta";
import { Reveal, ScrollLine, TitleReveal } from "./motion";

const STEPS = [
  { t: "Saca su número", d: "Con el QR de la puerta o en el mostrador. Sin bajar ninguna app." },
  { t: "Sigue su turno", d: "Lo ve en su celular y en la tele de la sala. Puede ir a tomar algo." },
  { t: "Se atiende y se cobra", d: "El barbero lo llama, termina y el cobro cae en la caja del día." },
];

/** #02 Así funciona. Es la única demo del turno 18 de la portada. */
export function HowItWorks() {
  return (
    <section id="como" className="gl-sec gl-blue relative overflow-hidden" aria-labelledby="como-title">
      <div className="gl-wrap gl-side">
        <div className="flex flex-col gap-4">
          <SectionTag n="02">Así funciona</SectionTag>
          <TitleReveal id="como-title" className="gl-h2 d" text="Un turno en tres pasos." />
          <div className="gl-steps">
            <ScrollLine className="gl-step-line gl-pole" />
            <ol>
              {STEPS.map((s, i) => (
                <Reveal as="li" key={s.t} index={i}>
                  <span className="gl-step-n d" aria-hidden="true">{i + 1}</span>
                  <div>
                    <h3>{s.t}</h3>
                    <p className="gl-body mt-1">{s.d}</p>
                  </div>
                </Reveal>
              ))}
            </ol>
          </div>
          <div className="mt-2"><Cta>Probalo en tu barbería</Cta></div>
        </div>
        <Reveal className="flex flex-col gap-3">
          {/* TODO(video): regrabar la demo con el diseño nuevo, versión vertical 9:16 para celular
              y las dos en MP4 (H.264) + WebM. Hoy solo existe la horizontal en WebM. */}
          <div className="gl-video">
            <video
              controls
              muted
              playsInline
              preload="none"
              poster="/turno-18-poster.webp"
              width={1120}
              height={600}
              aria-label="Video de 17 segundos: el turno 18, de la puerta a la caja"
            >
              <source src="/turno-18.webm" type="video/webm" />
              <a href="/turno-18.webm">Ver el video del turno 18</a>
            </video>
          </div>
          <p className="text-[14px] text-on-blue-muted">El turno #18, de la puerta a la caja (17 s). Datos de ejemplo de Barbería Central.</p>
        </Reveal>
      </div>
    </section>
  );
}
