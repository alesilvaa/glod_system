"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { phaseInfo, type BoOrg, type Plan } from "../schema";
import { formatDay, health, HEALTH_LABEL, type Health } from "../tasks";
import { HealthBadge, usageText } from "../usage";

const STATES = {
  trial: { label: "En prueba", match: (o: BoOrg) => o.phase === "trial" },
  active: { label: "Activos", match: (o: BoOrg) => o.phase === "active" },
  expired: { label: "Vencidos", match: (o: BoOrg) => o.phase === "grace" || o.phase === "read_only" },
  suspended: { label: "Suspendidos", match: (o: BoOrg) => o.suspended_at !== null },
  canceled: { label: "Cancelados", match: (o: BoOrg) => o.phase === "canceled" && o.suspended_at === null },
};
type State = keyof typeof STATES;
const select = "h-12 min-w-0 flex-1 rounded-xl bg-surface px-3 text-body-md text-text-main sm:flex-none";

/** Todos los negocios, con búsqueda y filtros por estado de la cuenta y por uso. */
export function OrgTable({ orgs, plans }: { orgs: BoOrg[]; plans: Plan[] }) {
  const [q, setQ] = useState("");
  const [state, setState] = useState<State | "">("");
  const [use, setUse] = useState<Health | "">("");
  const text = q.trim().toLowerCase();
  const shown = orgs.filter((o) =>
    (!state || STATES[state].match(o)) && (!use || health(o) === use) &&
    `${o.name} ${o.slug} ${o.owner_name ?? ""} ${o.owner_email ?? ""} ${o.contact_phone ?? ""}`.toLowerCase().includes(text));
  const filtered = Boolean(text || state || use);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label="Buscar negocio" placeholder="Buscar por nombre, dirección, correo o celular" value={q} onChange={(e) => setQ(e.target.value)}
          className="h-12 min-w-0 flex-1 basis-full rounded-xl bg-surface px-4 text-body-md text-text-main sm:basis-60" />
        <select aria-label="Estado de la cuenta" className={select} value={state} onChange={(e) => setState(e.target.value as State | "")}>
          <option value="">Cuenta</option>
          {Object.entries(STATES).map(([k, s]) => <option key={k} value={k}>{s.label} ({orgs.filter(s.match).length})</option>)}
        </select>
        <select aria-label="Uso" className={select} value={use} onChange={(e) => setUse(e.target.value as Health | "")}>
          <option value="">Uso</option>
          {Object.entries(HEALTH_LABEL).map(([k, label]) => <option key={k} value={k}>{label} ({orgs.filter((o) => health(o) === k).length})</option>)}
        </select>
        {filtered ? (
          <Button variant="ghost" size="touch" className="text-on-app-bg hover:bg-app-bg-elevated hover:text-on-app-bg"
            onClick={() => { setQ(""); setState(""); setUse(""); }}>Limpiar</Button>
        ) : null}
      </div>
      <p role="status" className="text-label-lg text-on-blue-muted">{filtered ? `${shown.length} de ${orgs.length}` : `${orgs.length}`} {orgs.length === 1 ? "negocio" : "negocios"}</p>
      {shown.length === 0 ? (
        <p className="rounded-2xl bg-surface p-6 text-center text-body-md text-text-muted">{filtered ? "Ningún negocio coincide con los filtros." : "Todavía no hay negocios."}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((o) => <OrgRow key={o.id} org={o} plans={plans} />)}
        </ul>
      )}
    </div>
  );
}

function OrgRow({ org, plans }: { org: BoOrg; plans: Plan[] }) {
  const status = phaseInfo(org, plans);
  const h = health(org);
  return (
    <li aria-label={org.name} className="rounded-2xl bg-surface text-text-main">
      <Link href={`/backoffice/negocios/${org.id}`} aria-label={`Ver ficha de ${org.name}`} className="flex flex-wrap items-center gap-3 rounded-2xl p-4 hover:bg-surface-tint">
        <span className="flex min-w-0 flex-1 basis-72 flex-col gap-0.5">
          <span className="text-body-lg break-words"><strong>{org.name}</strong> <span className="text-text-muted">/{org.slug}</span></span>
          <span className="text-label-sm break-words text-text-muted">
            {org.owner_name ?? "Sin nombre"} · {org.owner_email ?? "sin correo"}{org.contact_phone ? ` · +${org.contact_phone}` : " · sin celular"}
          </span>
          <span className="text-label-sm text-text-muted">{usageText(org.usage)}</span>
          <span className="text-label-sm text-text-muted">
            Alta {formatDate(org.created_at)} · {org.branches}/{org.max_branches ?? "∞"} suc. · {org.staff}/{org.max_staff ?? "∞"} barberos · {org.paid_total_gs > 0 ? `Pagó ${formatGs(org.paid_total_gs)} en total` : "Sin pagos"}
          </span>
          {org.next_contact_on ? (
            <span className="flex items-center gap-1.5 text-label-sm"><CalendarClock aria-hidden className="size-4 shrink-0" /> Contactar el {formatDay(org.next_contact_on)}</span>
          ) : null}
        </span>
        <span className="flex flex-wrap gap-2 lg:flex-col lg:items-end">
          <span className={cn("rounded-full px-3 py-1 text-label-sm", status.cls)}>{status.text}</span>
          {h ? <HealthBadge value={h} /> : null}
        </span>
      </Link>
    </li>
  );
}
