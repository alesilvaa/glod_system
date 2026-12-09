import { SectionTag } from "./cta";
import { CountUp, Grow, Reveal, TitleReveal } from "./motion";
import { RingArc } from "./ring-arc";
import { SnapCarousel } from "./snap-carousel";


/** #03 Funciones: mosaico de mini pantallas (no tarjetas de texto). */
export function FeaturesBento() {
  return (
    <section id="funciones" className="gl-sec" aria-labelledby="funciones-title">
      <div className="gl-wrap flex flex-col gap-8">
        <div className="flex flex-col gap-4">
          <SectionTag n="03">Funciones</SectionTag>
          <TitleReveal id="funciones-title" className="gl-h2 d" text="Todo lo del día, en un solo lugar." />
        </div>
        <SnapCarousel className="gl-bento" label="Funciones de Glød" labels={["La fila, en la tele", "Cobro y caja", "Comisiones", "Metas"]}>
          <Reveal as="article" className="gl-bx gl-bx-a w-full bg-app-bg text-white" index={0}>
            <div>
              <h3 className="d gl-bt">La fila, en la tele</h3>
              <p className="gl-bs text-on-blue-muted!">Número por QR. Aviso cuando le toca.</p>
            </div>
            <div className="flex flex-col gap-2.5 rounded-[14px] border-[5px] border-slate-800 bg-[#0B1F55] p-3.5" aria-hidden="true">
              <div className="flex items-center justify-between gap-3 rounded-[10px] bg-primary px-3.5 py-3">
                <div>
                  <p className="text-[14px] font-bold tracking-[0.06em] text-blue-200">AHORA</p>
                  <p className="d text-[56px] leading-none">#18</p>
                </div>
                <p className="d text-right text-[24px] leading-[1.1]">Carlos M.<br /><span className="text-blue-200">Sillón 2</span></p>
              </div>
              <p className="gl-q"><span className="d">#19</span>Ana R.<em>5 min</em></p>
              <p className="gl-q"><span className="d">#20</span>Julio B.<em>15 min</em></p>
              <p className="gl-q"><span className="d">#21</span>Lucas F.<em>25 min</em></p>
            </div>
            <div className="flex items-center gap-3">
              <span className="gl-qr" aria-hidden="true" />
              <p className="text-[14px] text-on-blue-muted">El QR va en la puerta. Sin app.</p>
            </div>
          </Reveal>

          <Reveal as="article" className="gl-bx gl-bx-b w-full bg-surface-tint" index={1}>
            <div>
              <h3 className="d gl-bt text-app-bg">Cobro y caja</h3>
              <p className="gl-bs">Cobrás en dos toques.</p>
            </div>
            <div className="flex flex-wrap items-end justify-between gap-3" aria-hidden="true">
              <p className="d text-[48px] leading-none text-app-bg tabular-nums">Gs. 145.000</p>
              <span className="inline-flex min-h-11 items-center rounded-xl bg-primary px-[18px] text-[15px] font-semibold text-white">Cobrar</span>
            </div>
            <div className="flex flex-wrap gap-2" aria-hidden="true">
              <span className="gl-chip on">Efectivo</span><span className="gl-chip">Transferencia</span><span className="gl-chip">Tarjeta</span>
            </div>
          </Reveal>

          <Reveal as="article" className="gl-bx w-full border border-border-subtle" index={2}>
            <div>
              <h3 className="d gl-bt text-app-bg">Comisiones <span className="gl-pro">Pro</span></h3>
              <p className="gl-bs">Calculadas solas.</p>
            </div>
            <div className="flex flex-col gap-2.5" aria-hidden="true">
              {[["Diego", "Gs. 165.000", 82], ["Leo", "Gs. 120.000", 60], ["Marcos", "Gs. 90.000", 45]].map(([n, v, w], i) => (
                <div key={n} className="gl-bar">
                  <p>{n}<b>{v}</b></p>
                  <span><Grow className="block" style={{ width: `${w}%` }} delay={0.2 + i * 0.06} /></span>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal as="article" className="gl-bx w-full border border-border-subtle" index={3}>
            <div>
              <h3 className="d gl-bt text-app-bg">Metas <span className="gl-pro">Pro</span></h3>
              <p className="gl-bs">Reportes de la semana y del mes.</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="gl-ring" role="img" aria-label="Meta del mes al 72 %">
                <svg viewBox="0 0 112 112" aria-hidden="true">
                  <circle cx="56" cy="56" r="50" fill="none" stroke="#DCE4F5" strokeWidth="12" />
                  <RingArc />
                </svg>
                <span className="d" aria-hidden="true"><CountUp value={72} format="pct" /></span>
              </div>
              <p className="text-[15px] leading-[1.4] text-text-muted">Meta del mes<br /><b className="text-text-main tabular-nums">Gs. 18.000.000</b></p>
            </div>
          </Reveal>
        </SnapCarousel>
        <p className="text-[14px] text-text-muted">Datos de ejemplo.</p>
      </div>
    </section>
  );
}
