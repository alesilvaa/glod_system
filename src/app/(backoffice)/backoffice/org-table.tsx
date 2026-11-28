"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { activatePlan, extendTrial, setExtraBranches } from "./actions";

export type BoOrg = {
  id: string; name: string; slug: string; created_at: string; status: "trialing" | "expired" | "active" | "canceled";
  plan_code: string | null; requested_plan_code: string | null; requested_at: string | null; trial_ends_at: string | null;
  current_period_end: string | null; branches: number; staff: number; max_branches: number | null; owner_email: string | null; sales_30d: number;
};

const STATUS: Record<BoOrg["status"], { label: string; cls: string }> = {
  trialing: { label: "Prueba", cls: "bg-info-bg text-on-info-bg" },
  expired: { label: "Vencido", cls: "bg-danger-bg text-on-danger-bg" },
  active: { label: "Activo", cls: "bg-success-bg text-on-success-bg" },
  canceled: { label: "Cancelado", cls: "bg-neutral-bg text-on-neutral-bg" },
};
const sel = "h-10 rounded-lg border border-input bg-surface-tint px-2 text-label-lg";

export function OrgTable({ orgs, plans }: { orgs: BoOrg[]; plans: { code: string; name: string }[] }) {
  const [q, setQ] = useState("");
  const shown = orgs.filter((o) => `${o.name} ${o.slug} ${o.owner_email ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="flex flex-col gap-4">
      <input aria-label="Buscar negocio" placeholder="Buscar por nombre, dirección o correo" value={q} onChange={(e) => setQ(e.target.value)}
        className="h-12 rounded-xl bg-surface px-4 text-body-md text-text-main" />
      <ul className="flex flex-col gap-3">
        {shown.map((o) => <OrgRow key={o.id} org={o} plans={plans} />)}
      </ul>
    </div>
  );
}

function OrgRow({ org, plans }: { org: BoOrg; plans: { code: string; name: string }[] }) {
  const [pending, start] = useTransition();
  const [plan, setPlan] = useState(org.requested_plan_code ?? org.plan_code ?? plans[0]?.code ?? "starter");
  const [months, setMonths] = useState(1);
  const [days, setDays] = useState(7);
  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => { const r = await fn(); if (r.ok) toast.success(r.message ?? "Listo"); else toast.error(r.error ?? "No se pudo."); });

  return (
    <li aria-label={org.name} className="flex flex-col gap-3 rounded-2xl bg-surface p-4 text-text-main">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-body-lg"><strong>{org.name}</strong> <span className="text-text-muted">/{org.slug}</span></span>
          <span className="text-label-sm text-text-muted">
            {org.owner_email ?? "sin dueño"} · alta {formatDate(org.created_at)} · {org.branches} suc. · {org.staff} barberos · {org.sales_30d} ventas (30 d)
          </span>
        </div>
        <span className={cn("rounded-full px-3 py-1 text-label-sm", STATUS[org.status].cls)}>
          {STATUS[org.status].label}{org.plan_code && org.status === "active" ? ` · ${org.plan_code}` : ""}
        </span>
      </div>
      <p className="text-label-sm text-text-muted">
        {org.status === "trialing" && org.trial_ends_at ? `Prueba hasta ${formatDate(org.trial_ends_at)}. ` : ""}
        {org.status === "active" && org.current_period_end ? `Pagado hasta ${formatDate(org.current_period_end)}. ` : ""}
        {org.requested_plan_code ? <strong className="text-primary">Pidió el plan {org.requested_plan_code}{org.requested_at ? ` el ${formatDate(org.requested_at)}` : ""}.</strong> : null}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label={`Plan para ${org.name}`} className={sel} value={plan} onChange={(e) => setPlan(e.target.value)}>
          {plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
        </select>
        <select aria-label={`Meses para ${org.name}`} className={sel} value={months} onChange={(e) => setMonths(Number(e.target.value))}>
          {[1, 3, 6, 12].map((m) => <option key={m} value={m}>{m} {m === 1 ? "mes" : "meses"}</option>)}
        </select>
        <Button size="touch" disabled={pending} onClick={() => run(() => activatePlan(org.id, plan, months))}>Activar plan</Button>
        {org.status === "trialing" || org.status === "expired" ? (
          <>
            <select aria-label={`Días de prueba para ${org.name}`} className={sel} value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {[3, 7, 14, 30].map((d) => <option key={d} value={d}>+{d} días</option>)}
            </select>
            <Button variant="secondary" size="touch" disabled={pending} onClick={() => run(() => extendTrial(org.id, days))}>Extender prueba</Button>
          </>
        ) : null}
        <select aria-label={`Sucursales extra para ${org.name}`} className={sel} defaultValue=""
          onChange={(e) => e.target.value !== "" && run(() => setExtraBranches(org.id, Number(e.target.value)))}>
          <option value="" disabled>Sucursales extra…</option>
          {[0, 1, 2, 3, 5].map((n) => <option key={n} value={n}>{n === 0 ? "Sin extra" : `+${n}`}</option>)}
        </select>
      </div>
    </li>
  );
}
