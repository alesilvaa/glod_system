"use client";

import { useState } from "react";
import { BarChart3, ChevronDown, LayoutDashboard, Scissors, Ticket as TicketIcon, UsersRound, Wallet } from "lucide-react";
import { motion } from "motion/react";
import { GlodMark } from "@/components/layout/glod-mark";
import { GLOD_SPRING, RollingGs } from "@/components/motion/primitives";
import { formatGs } from "@/lib/money";
import { StaffStatusBadge, Ticket } from "@/modules/core/queue/components/bits";
import { BASE_PAYMENTS, demoSnapshot, useDemoTour, VISIT } from "./demo-tour";
import "./operations-preview.css";

const SERVICES = [
  { name: VISIT.service, min: 30, price: VISIT.price, count: 6 },
  { name: "Degradado", min: 35, price: 60_000, count: 5 },
  { name: "Perfilado de barba", min: 20, price: 35_000, count: 3 },
];

const TEAM = [
  { name: "Marcos", chair: "Sillón 1", count: 5, status: "busy" },
  { name: "Diego", chair: "Sillón 2", count: 4, status: "busy" },
  { name: "Leo", chair: "Sillón 3", count: 5, status: "busy" },
] as const;

const PREVIOUS_DAYS = [
  ["Dom", 360_000], ["Lun", 0], ["Mar", 810_000], ["Mié", 670_000], ["Jue", 910_000], ["Vie", 1_050_000],
] as const;

function Overview() {
  const { step } = useDemoTour();
  const { total, services } = demoSnapshot(step);
  const days = [...PREVIOUS_DAYS, ["Hoy", total] as const];
  const maxDay = Math.max(...days.map(([, amount]) => amount));
  const [dayIndex, setDayIndex] = useState(days.length - 1);
  const [selectedDay, selectedRevenue] = days[dayIndex];
  return (
    <>
      <div className="panel-kpis">
        <div><span>Ingresos hoy</span><strong><RollingGs value={total} /></strong></div>
        <div><span>Servicios hechos</span><strong>{services}</strong></div>
        <div><span>Espera promedio</span><strong>12 <small>min</small></strong></div>
      </div>
      <div className="panel-paper panel-chart">
        <div className="panel-chart-heading">
          <h3>Ingresos últimos 7 días</h3>
          <output>{selectedDay} · {formatGs(selectedRevenue)}</output>
        </div>
        <ul aria-label="Consultá los ingresos por día">{days.map(([day, value], index) => (
          <li key={day}>
            <button type="button" aria-label={`${day}, ${formatGs(value)}`} aria-pressed={index === dayIndex} onClick={() => setDayIndex(index)}>
              <span aria-hidden className="panel-chart-bar" style={{ height: `${value / maxDay * 100}%` }} />
              <small aria-hidden>{day}</small>
            </button>
          </li>
        ))}</ul>
      </div>
    </>
  );
}

function Services() {
  return (
    <div className="panel-paper">
      <table aria-label="Precios y duración de los servicios">
        <thead><tr><th>Servicio</th><th>Duración</th><th>Precio</th></tr></thead>
        <tbody>{SERVICES.map((s) => (
          <tr key={s.name}><th scope="row">{s.name}</th><td>{s.min} min</td><td>{formatGs(s.price)}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function Team() {
  const { step } = useDemoTour();
  const { diegoServices } = demoSnapshot(step);
  return <ul className="panel-cards">{TEAM.map((person) => (
    <li key={person.name}>
      <span className="panel-initial" aria-hidden>{person.name[0]}</span>
      <div><strong>{person.name}</strong><small>{person.chair} · {person.name === VISIT.barber ? diegoServices : person.count} servicios</small></div>
      <StaffStatusBadge status={person.name === VISIT.barber && step >= 3 ? "available" : person.status} />
    </li>
  ))}</ul>;
}

function Queue() {
  const { step } = useDemoTour();
  const { waiting } = demoSnapshot(step);
  return <ol className="panel-cards">{waiting.map((turn) => (
    <li key={turn.ticket_no}>
      <Ticket no={turn.ticket_no} size="md" className="panel-queue-number" />
      <div><strong>{turn.name}</strong><small>{turn.staff ? `Pidió a ${turn.staff}` : "Primero disponible"}</small></div>
      <span>{turn.wait_min} min aprox.</span>
    </li>
  ))}</ol>;
}

function Cash() {
  const { step } = useDemoTour();
  const { total, cash } = demoSnapshot(step);
  return <div className="panel-paper panel-cash">
    <div className="panel-total"><span>Total cobrado</span><strong><RollingGs value={total} /></strong></div>
    <dl>
      <div><dt>Efectivo</dt><dd>{formatGs(cash)}</dd></div>
      <div><dt>Transferencia / QR</dt><dd>{formatGs(BASE_PAYMENTS.transfer)}</dd></div>
      <div><dt>Tarjeta</dt><dd>{formatGs(BASE_PAYMENTS.card)}</dd></div>
    </dl>
  </div>;
}

function Reports() {
  const { step } = useDemoTour();
  const { posted, total, diegoServices } = demoSnapshot(step);
  const serviceRevenue = posted + SERVICES.reduce((sum, s) => sum + s.price * s.count, 0);
  const serviceShare = Math.round(serviceRevenue / total * 100);
  return <div className="panel-paper panel-report">
    <h3>Servicios y productos</h3>
    <strong>{serviceShare}%</strong><p>de los ingresos vienen de servicios</p>
    <div className="panel-share" aria-hidden><span style={{ width: `${serviceShare}%` }} /></div>
    <dl><div><dt>Servicios</dt><dd>{formatGs(serviceRevenue)}</dd></div><div><dt>Productos</dt><dd>{formatGs(total - serviceRevenue)}</dd></div><div><dt>Servicios de Diego</dt><dd>{diegoServices} cortes</dd></div></dl>
  </div>;
}

const VIEWS = [
  { label: "Resumen", title: "Tu negocio hoy", icon: LayoutDashboard, content: Overview },
  { label: "Servicios", title: "Catálogo de servicios", icon: Scissors, content: Services },
  { label: "Equipo", title: "Equipo de la sucursal", icon: UsersRound, content: Team },
  { label: "Turnos", title: "Fila del mostrador", icon: TicketIcon, content: Queue },
  { label: "Caja", title: "Caja de hoy", icon: Wallet, content: Cash },
  { label: "Reportes", title: "Reporte del día", icon: BarChart3, content: Reports },
];

export function OperationsPreview() {
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const { step } = useDemoTour();
  const { total, waiting } = demoSnapshot(step);

  return (
    <section aria-label="Panel interactivo de GLØD" className="glod-panel" data-expanded={expanded}>
      <div className="panel-toolbar">
        <div><GlodMark /><span className="panel-branch">Casa Central</span></div>
        <span className="panel-demo">Datos de ejemplo</span>
      </div>
      <div className="panel-pocket">
        <dl>
          <div><dt>Próximo turno</dt><dd><b>#{waiting[0].ticket_no}</b> {waiting[0].name}</dd></div>
          <div><dt>En el sillón {step === 2 ? "2" : "1"}</dt><dd>{step === 2 ? "Carlos con Diego" : "Mauro con Marcos"}</dd></div>
          <div><dt>Cobrado hoy</dt><dd><RollingGs value={total} /></dd></div>
        </dl>
        <button type="button" aria-expanded={expanded} aria-controls="panel-explorer" onClick={() => setExpanded(!expanded)}>
          {expanded ? "Cerrar el panel" : "Explorar el panel"} <ChevronDown aria-hidden />
        </button>
      </div>
      <div id="panel-explorer">
        <div role="group" aria-label="Vistas del panel" className="panel-nav">
          {VIEWS.map(({ label, icon: Icon }, index) => {
            const selected = active === index;
            return (
              <button
                key={label}
                type="button"
                aria-pressed={selected}
                aria-controls={`panel-view-${index}`}
                onClick={() => setActive(index)}
              >
                {selected ? (
                  <motion.span
                    layoutId="panel-nav-pill"
                    className="panel-nav-pill"
                    transition={GLOD_SPRING}
                    aria-hidden="true"
                  />
                ) : null}
                <span className="panel-nav-label">
                  <Icon aria-hidden />
                  {label}
                </span>
              </button>
            );
          })}
        </div>
        <div className="panel-views">
          {VIEWS.map(({ title, content: Content }, index) => (
            <div key={title} id={`panel-view-${index}`} className="panel-view" inert={active !== index} data-active={active === index}>
              <div className="panel-title"><h2>{title}</h2><span>Sábado · Casa Central</span></div>
              <Content />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
