"use client";

import { motion, useReducedMotion } from "motion/react";
import { GLOD_EASE, ScrollScaleImage } from "@/components/motion/primitives";

const MICRO_CATALOG = [
  { name: "Corte clásico", meta: "30 min", price: "Gs. 50.000" },
  { name: "Degradado", meta: "35 min", price: "Gs. 60.000" },
  { name: "Perfilado barba", meta: "20 min", price: "Gs. 35.000" },
] as const;

const MICRO_CHAIRS = [
  { chair: "Sillón 1", barber: "Marcos", state: "Atendiendo", tone: "busy" },
  { chair: "Sillón 2", barber: "Diego", state: "Libre", tone: "free" },
] as const;

const MICRO_BARS = [44, 62, 54, 78, 92, 68, 86] as const;

function CatalogMicroUi() {
  return (
    <div className="micro-ui micro-catalog" aria-hidden="true">
      {MICRO_CATALOG.map((row) => (
        <div key={row.name} className="micro-catalog-row">
          <span>{row.name}</span>
          <small>{row.meta}</small>
          <b>{row.price}</b>
        </div>
      ))}
    </div>
  );
}

function ChairsMicroUi() {
  return (
    <div className="micro-ui micro-chairs" aria-hidden="true">
      {MICRO_CHAIRS.map((c) => (
        <div key={c.chair} className="micro-chair-row">
          <div>
            <b>{c.barber}</b>
            <small>{c.chair}</small>
          </div>
          <span className="micro-pill" data-tone={c.tone}>{c.state}</span>
        </div>
      ))}
    </div>
  );
}

function CashMicroUi() {
  const reduced = useReducedMotion();
  return (
    <div className="micro-ui micro-cash" aria-hidden="true">
      <div className="micro-cash-head">
        <span>Caja de hoy</span>
        <b>Gs. 830.000</b>
      </div>
      <div className="micro-cash-bar">
        <motion.span
          className="micro-cash-seg micro-cash-seg--cash"
          initial={reduced ? false : { scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.5, ease: GLOD_EASE }}
        />
        <motion.span
          className="micro-cash-seg micro-cash-seg--qr"
          initial={reduced ? false : { scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.5, delay: 0.08, ease: GLOD_EASE }}
        />
        <motion.span
          className="micro-cash-seg micro-cash-seg--card"
          initial={reduced ? false : { scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.5, delay: 0.16, ease: GLOD_EASE }}
        />
      </div>
      <div className="micro-cash-legend">
        <span>Efectivo 54%</span>
        <span>QR 31%</span>
        <span>Tarjeta 15%</span>
      </div>
    </div>
  );
}

function ReportsMicroUi() {
  const reduced = useReducedMotion();
  return (
    <div className="micro-ui micro-reports" aria-hidden="true">
      <div className="micro-reports-head">
        <span>Últimos 7 días</span>
        <b>12 min espera</b>
      </div>
      <div className="micro-bars">
        {MICRO_BARS.map((height, idx) => (
          <motion.span
            key={idx}
            className="micro-bar"
            data-highlight={idx === MICRO_BARS.length - 1}
            style={{ height: `${height}%` }}
            initial={reduced ? false : { scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ duration: 0.42, delay: idx * 0.04, ease: GLOD_EASE }}
          />
        ))}
      </div>
    </div>
  );
}

const FEATURES = [
  { title: "Servicios y productos", description: "Cortes, precios y productos de tu local siempre ordenados.", preview: CatalogMicroUi },
  { title: "Barberos y turnos", description: "Cada sillón con su cliente, su estado y su fila en vivo.", preview: ChairsMicroUi },
  { title: "Cobros y caja", description: "Efectivo, tarjeta y transferencias separados desde el primer cobro.", preview: CashMicroUi },
  { title: "Reportes", description: "Ingresos, cortes por barbero y tiempos reales de espera.", preview: ReportsMicroUi },
] as const;

export function PerspectiveCards() {
  return (
    <section className="glod-features" id="plataforma" aria-labelledby="platform-title">
      <div className="glod-container">
        <div className="glod-features-top">
          <div className="glod-features-intro">
            <p className="glod-eyebrow"><span aria-hidden /> Plataforma</p>
            <h2 id="platform-title">Del catálogo al cierre de caja</h2>
            <p className="glod-feature-note">
              Todo conectado en una sola operación diaria. Stock, comisiones, metas y gestión de varias sucursales según el plan.
            </p>
          </div>
          <ScrollScaleImage
            containerClassName="glod-salon-frame"
            src="/glod-salon-live.webp"
            alt="Barbero atendiendo a un cliente mientras la sala espera mirando la pantalla de turnos."
            fill
            sizes="(max-width: 900px) 94vw, 560px"
          />
        </div>

        <ul className="glod-feature-grid">
          {FEATURES.map(({ title, description, preview: Preview }) => (
            <li key={title} className="glod-feature-card">
              <Preview />
              <div className="glod-feature-copy">
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
