"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { SectionTag } from "./cta";
import { TitleReveal } from "./motion";

const PEOPLE = [
  { id: "dueno", ini: "D", label: "Dueño", device: "Celular o compu", title: "Tu barbería, en el bolsillo.", text: "Cuánto entró hoy, desde donde estés." },
  { id: "recepcion", ini: "R", label: "Recepción", device: "Tablet del mostrador", title: "La fila y los sillones, de un vistazo.", text: "Llama al siguiente y cobra en dos toques." },
  { id: "barbero", ini: "B", label: "Barbero", device: "Su celular", title: "Llama, corta y ve lo que ganó.", text: "Su fila y su comisión, en su celular." },
  { id: "cliente", ini: "C", label: "Cliente", device: "Su celular, sin app", title: "Espera tranquilo, sin bajar nada.", text: "Sigue su número desde el QR." },
] as const;

/** #04 Para cada persona: pestañas con inicial y un escenario con el dispositivo de cada uno. */
export function PeopleTabs() {
  const [tab, setTab] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const cur = PEOPLE[tab];

  const onKey = (e: KeyboardEvent) => {
    const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    let next = delta === undefined ? null : (tab + delta + PEOPLE.length) % PEOPLE.length;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = PEOPLE.length - 1;
    if (next === null) return;
    e.preventDefault();
    setTab(next);
    refs.current[next]?.focus();
  };

  return (
    <section className="gl-sec gl-tint" aria-labelledby="personas-title">
      <div className="gl-wrap gl-p4">
        <div className="flex flex-col gap-5">
          <SectionTag n="04">Para cada persona</SectionTag>
          <TitleReveal id="personas-title" className="gl-h2 d" text="Cada uno, en su pantalla." />
          <div className="gl-ptabs" role="tablist" aria-label="Personas" onKeyDown={onKey}>
            {PEOPLE.map((p, i) => (
              <button
                key={p.id}
                ref={(el) => { refs.current[i] = el; }}
                type="button"
                role="tab"
                id={`gl-tab-${p.id}`}
                aria-selected={i === tab}
                aria-controls="gl-stage"
                tabIndex={i === tab ? 0 : -1}
                className="gl-ptab"
                onClick={() => setTab(i)}
              >
                <span className="gl-av d" aria-hidden="true">{p.ini}</span>
                <span className="flex flex-col items-start"><span>{p.label}</span><small>{p.device}</small></span>
              </button>
            ))}
          </div>
          <div key={cur.id} className="gl-dev flex flex-col gap-1.5">
            <h3 className="d text-[28px] leading-[1.05] text-app-bg">{cur.title}</h3>
            <p className="gl-body">{cur.text}</p>
          </div>
        </div>

        <div id="gl-stage" className="gl-stage" role="tabpanel" aria-labelledby={`gl-tab-${cur.id}`}>
          <span className="gl-stage-l d" aria-hidden="true">{cur.ini}</span>
          <Device id={cur.id} />
        </div>
      </div>
      <p className="gl-wrap mt-4 text-[14px] text-text-muted">Datos de ejemplo.</p>
    </section>
  );
}

function Device({ id }: { id: (typeof PEOPLE)[number]["id"] }) {
  if (id === "dueno") return (
    <div key={id} className="gl-phone gl-dev" role="img" aria-label="Celular del dueño con el resumen del día: Gs. 780.000 cobrados, 14 servicios y 12 minutos de espera">
      <div className="scr" aria-hidden="true">
        <p className="gl-mut">Hoy · Barbería Central</p>
        <p className="gl-mut mt-3.5">Cobrado</p>
        <p className="d text-[38px] leading-none text-app-bg">Gs. 780.000</p>
        <div className="gl-chart">
          {[40, 55, 48, 62, 70, 100, 35].map((h, i) => <i key={i} className={i === 5 ? "hi" : undefined} style={{ height: `${h}%` }} />)}
        </div>
        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <div className="gl-kp"><b className="d">14</b>servicios</div>
          <div className="gl-kp"><b className="d">12 min</b>de espera</div>
        </div>
      </div>
    </div>
  );
  if (id === "recepcion") return (
    <div key={id} className="gl-tabl gl-dev" role="img" aria-label="Tablet del mostrador con la fila y los barberos">
      <div className="scr" aria-hidden="true">
        <div className="flex flex-col gap-2">
          <p className="gl-mut">En espera · 3</p>
          <p className="gl-ql"><b className="d">#18</b>Carlos M.</p>
          <p className="gl-ql"><b className="d">#19</b>Ana R.</p>
          <p className="gl-ql"><b className="d">#20</b>Julio B.</p>
        </div>
        <div className="flex flex-col gap-2">
          <p className="gl-mut">Barberos</p>
          <p className="gl-bl">Diego<span className="gl-st bg-info-bg text-on-info-bg">● Atiende</span></p>
          <p className="gl-bl">Leo<span className="gl-st bg-success-bg text-on-success-bg">● Libre</span></p>
          <p className="gl-bl">Marcos<span className="gl-st bg-neutral-bg text-on-neutral-bg">● Descanso</span></p>
        </div>
        <span className="gl-cta md:col-span-2">Llamar #18 a Leo</span>
      </div>
    </div>
  );
  if (id === "barbero") return (
    <div key={id} className="gl-phone gl-dev" role="img" aria-label="Celular del barbero con su próximo turno y su comisión de hoy">
      <div className="scr flex flex-col gap-3" aria-hidden="true">
        <p className="gl-mut">Hola, Diego</p>
        <div className="rounded-2xl bg-surface-tint p-4">
          <p className="gl-mut">Siguiente</p>
          <p className="d text-[56px] leading-none text-app-bg">#18</p>
          <p className="text-[16px] font-semibold">Carlos M. · Degradado</p>
        </div>
        <span className="gl-cta">Atender #18</span>
        <div className="mt-auto flex items-baseline justify-between border-t-2 border-dashed border-border-subtle pt-3">
          <span className="gl-mut">Comisión hoy</span><b className="d text-[26px] text-success">Gs. 165.000</b>
        </div>
      </div>
    </div>
  );
  return (
    <div key={id} className="gl-phone gl-dev" role="img" aria-label="Celular del cliente con su número de turno: faltan 2 turnos, unos 15 minutos">
      <div className="scr flex flex-col gap-3.5 bg-app-bg! text-white" aria-hidden="true">
        <p className="text-[14px] text-on-blue-muted">Barbería Central</p>
        <div className="gl-ticket bg-white px-4 py-[18px] text-center text-text-main">
          <p className="gl-mut">Tu número</p>
          <p className="d text-[88px] leading-none text-app-bg">#18</p>
          <div className="gl-perf my-2.5" />
          <p className="text-[16px] font-semibold">Faltan 2 turnos · 15 min</p>
        </div>
        <div className="gl-tdots"><i className="ok" /><i className="ok" /><i /><i /></div>
        <p className="text-center text-[14px] text-on-blue-muted">Te vibra el celular cuando te toca.</p>
      </div>
    </div>
  );
}
