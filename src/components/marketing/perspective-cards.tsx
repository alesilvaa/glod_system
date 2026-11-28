import { BarChart3, Check, ClipboardList, Receipt, Scissors } from "lucide-react";

const ROLES = [
  { icon: ClipboardList, title: "Mostrador", description: "Mirá quién está esperando, asigná un número y registrá el cobro." },
  { icon: Scissors, title: "Barbero", description: "Llamá al siguiente y registrá los servicios desde el celular." },
  { icon: BarChart3, title: "Dueño", description: "Revisá las ventas y el cierre de caja. Según el plan, también podés llevar comisiones, stock y reportes avanzados." },
];

export function PerspectiveCards() {
  return (
    <section id="para-tu-equipo" aria-labelledby="team-title" className="scroll-mt-22 border-t border-[#e0e5f3] bg-white text-[#141a30]">
      <div className="mx-auto grid max-w-[1360px] items-center gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_0.9fr] lg:gap-20 lg:px-12 lg:py-24">
        <div>
          <p className="mb-3 text-sm font-semibold text-[#2845b3]">Para tu equipo</p>
          <h2 id="team-title" className="max-w-[17ch] text-[clamp(2rem,5vw,3.55rem)] leading-[1.05] font-semibold tracking-[-0.055em]">
            Del primer turno al cierre de caja
          </h2>
          <ul className="mt-7 divide-y divide-[#e0e5f3]">
            {ROLES.map(({ icon: Icon, title, description }) => (
              <li key={title} className="flex items-start gap-4 py-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#eaf0ff] text-[#2845b3]">
                  <Icon aria-hidden className="size-5" />
                </span>
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-[#48536e] sm:text-base">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <figure className="flex justify-center rounded-3xl border border-[#dfe5f7] bg-[radial-gradient(ellipse_at_center,#d7e1ff,#f3f5fe_78%)] px-4 py-8 sm:p-10 lg:p-12">
          <div className="w-full max-w-sm rounded-2xl border border-[#dbe2f5] bg-white p-5 shadow-[0_18px_40px_#1e367b18] sm:p-7">
            <div className="flex items-center justify-between gap-2 border-b border-[#e0e5f3] pb-4">
              <p className="flex items-center gap-2 text-sm font-semibold"><Receipt aria-hidden className="size-5 text-[#2845b3]" /> Cierre de caja</p>
              <span className="text-xs text-[#48536e]">Ejemplo</span>
            </div>
            <p className="mt-5 text-sm text-[#48536e]">Total del día</p>
            <p className="num text-5xl leading-tight font-bold text-[#2845b3]">Gs. 1.850.000</p>
            <dl className="mt-4 grid gap-2 text-sm">
              <div className="flex justify-between gap-2"><dt className="text-[#48536e]">Efectivo</dt><dd className="font-semibold tabular-nums">Gs. 1.200.000</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-[#48536e]">Transferencias</dt><dd className="font-semibold tabular-nums">Gs. 650.000</dd></div>
              <div className="mt-2 flex justify-between gap-2 rounded-lg bg-[#e1f7eb] p-3 font-semibold text-[#155333]">
                <dt className="flex items-center gap-1.5"><Check aria-hidden className="size-4 shrink-0" /> Diferencia</dt>
                <dd className="tabular-nums">Gs. 0</dd>
              </div>
            </dl>
          </div>
        </figure>
      </div>
    </section>
  );
}
