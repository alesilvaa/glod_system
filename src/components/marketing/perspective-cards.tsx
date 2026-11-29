import { BarChart3, Scissors, UsersRound, Wallet } from "lucide-react";

const FEATURES = [
  { icon: Scissors, title: "Servicios y productos", description: "Cortes, precios y productos de tu local." },
  { icon: UsersRound, title: "Barberos y turnos", description: "Cada sillón con su cliente y su servicio." },
  { icon: Wallet, title: "Cobros y caja", description: "Efectivo, tarjeta y transferencias por separado." },
  { icon: BarChart3, title: "Reportes", description: "Ingresos, cortes por barbero y tiempos de espera." },
];

export function PerspectiveCards() {
  return (
    <section className="glod-features" id="plataforma" aria-labelledby="platform-title">
      <div className="glod-container">
        <h2 id="platform-title">Del catálogo al cierre de caja</h2>
        <ul className="glod-feature-grid">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <li key={title}>
              <Icon aria-hidden />
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ul>
        <p className="glod-feature-note">Stock, comisiones, metas y gestión de varias sucursales según el plan.</p>
      </div>
    </section>
  );
}
