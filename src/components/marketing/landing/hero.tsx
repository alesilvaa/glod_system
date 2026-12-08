import { Cta } from "./cta";
import { HeroAnnouncer } from "./hero-announcer";

const WORDS: { w: string; em?: boolean }[] = [
  { w: "Del" }, { w: "«¿quién", em: true }, { w: "sigue?»", em: true }, { w: "al" }, { w: "cierre" }, { w: "de" }, { w: "caja." },
];

/** Hero: se arma en el servidor y se anima con CSS (no espera JavaScript; cuida el LCP). */
export function Hero() {
  return (
    <section className="gl-hero gl-blue" aria-labelledby="hero-title">
      <div className="gl-big18 d" aria-hidden="true">#18</div>
      <div className="gl-wrap gl-hero-grid">
        <div className="gl-hero-copy">
          <p className="gl-eyebrow gl-in" style={{ "--gl-d": "0s" } as React.CSSProperties}>
            <span className="gl-pole" aria-hidden="true" />Para barberías por orden de llegada
          </p>
          <h1 id="hero-title" className="gl-h1 d" aria-label="Del «¿quién sigue?» al cierre de caja.">
            {WORDS.map(({ w, em }, i) => (
              <span key={w} aria-hidden="true">
                <span className="gl-w"><span style={{ "--i": i } as React.CSSProperties}>{em ? <em>{w}</em> : w}</span></span>
                {i < WORDS.length - 1 ? " " : null}
              </span>
            ))}
          </h1>
          <p className="gl-sub gl-in" style={{ "--gl-d": "0.3s" } as React.CSSProperties}>
            Tus clientes sacan número con un QR y siguen su turno en el celular y en la tele. Vos ves quién atiende y cuánto se cobró.
          </p>
          <div className="gl-in flex flex-wrap gap-3" style={{ "--gl-d": "0.4s" } as React.CSSProperties}>
            <Cta>Probá gratis 10 días</Cta>
            <Cta href="#como" variant="ghost">Ver cómo funciona</Cta>
          </div>
          <p className="gl-in text-[14px] text-on-blue-muted" style={{ "--gl-d": "0.5s" } as React.CSSProperties}>
            Sin tarjeta · Sin cobros automáticos · En guaraníes
          </p>
        </div>

        <div className="gl-hv gl-in" style={{ "--gl-d": "0.15s" } as React.CSSProperties}>
          <div className="gl-tv" role="img" aria-label="Tele de la sala de espera llamando al turno 18, Carlos, al sillón 2">
            <div className="gl-tv-s" aria-hidden="true">
              <div className="gl-tv-head">
                <div className="flex items-center gap-2.5">
                  <span className="gl-mpole" />
                  <div>
                    <p className="d text-[20px] leading-none">Barbería Central</p>
                    <p className="mt-1 text-[14px] text-on-blue-muted">Turnos por orden de llegada</p>
                  </div>
                </div>
                <span className="d hidden rounded-lg border border-app-border bg-app-bg-elevated px-2.5 py-1.5 text-[18px] tabular-nums md:inline">16:42</span>
              </div>
              <div className="gl-tv-grid">
                <div className="flex min-w-0 flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="d text-[18px] tracking-[0.04em]">Ahora llamando</p>
                    <span className="gl-swap">
                      <span className="gl-pill gl-c1" style={{ background: "#DBEAFE", color: "#1E3A8A" }}>Atendiendo</span>
                      <span className="gl-pill gl-c2" style={{ background: "#DCFCE7", color: "#14532D" }}><i style={{ background: "#15803D" }} />Pasar al sillón</span>
                    </span>
                  </div>
                  <div className="gl-call">
                    <div className="gl-lay gl-l1">
                      <div className="gl-tblk"><span>Turno</span><b className="d">#17</b></div>
                      <div className="min-w-0"><p className="d gl-nm">Ana</p><p className="d gl-ch">Sillón 1 · Con Leo</p></div>
                    </div>
                    <div className="gl-lay gl-l2">
                      <div className="gl-tblk"><span>Turno</span><b className="d">#18</b></div>
                      <div className="min-w-0"><p className="d gl-nm">Carlos</p><p className="d gl-ch">Sillón 2 · Con Diego</p></div>
                    </div>
                  </div>
                </div>
                <div className="gl-next">
                  <p className="d border-b border-border-subtle pb-1.5 text-[18px] text-primary">Próximos en fila</p>
                  <p className="nr d"><span>#19</span>Lucas</p>
                  <p className="nr d"><span>#20</span>Julio</p>
                  <p className="nr d"><span>#21</span>Marta</p>
                </div>
              </div>
            </div>
          </div>

          <div className="gl-phone-h gl-vib" role="img" aria-label="Celular del cliente: le toca pasar al sillón 2">
            <div className="gl-phone-h-s" aria-hidden="true">
              <div className="flex items-start justify-between gap-1.5">
                <div>
                  <p className="text-[14px] text-on-blue-muted">Barbería Central</p>
                  <p className="d text-[18px] leading-tight">En vivo</p>
                </div>
                <span className="gl-swap">
                  <span className="gl-pill gl-c1" style={{ background: "#DCFCE7", color: "#14532D" }}>En fila</span>
                  <span className="gl-pill gl-c2" style={{ background: "#1D4ED8", color: "#fff" }}>Te toca</span>
                </span>
              </div>
              <div className="gl-tk">
                <p className="text-[14px] font-semibold uppercase text-text-muted">Tu número</p>
                <p className="d text-[64px] leading-none text-primary tabular-nums">#18</p>
                <div className="gl-swap">
                  <div className="gl-lay gl-s1" style={{ background: "#EFF4FF", border: "1px solid #DCE4F5" }}>
                    <p className="d text-[18px]">Sos el próximo</p>
                    <p className="text-[14px] text-text-muted">Atendiendo: #17</p>
                  </div>
                  <div className="gl-lay gl-s2" style={{ background: "#DCFCE7", border: "1px solid #86EFAC" }}>
                    <p className="d text-[18px] text-on-success-bg">¡Te toca!</p>
                    <p className="text-[14px] font-semibold text-on-success-bg">Pasá al Sillón 2</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <span className="gl-fly d" aria-hidden="true" style={{ "--fx": "24px", "--fy": "-200px" } as React.CSSProperties}>#18</span>
          <HeroAnnouncer />
        </div>
      </div>
    </section>
  );
}
