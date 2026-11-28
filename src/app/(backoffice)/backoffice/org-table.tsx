"use client";

import { useState, useTransition } from "react";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { extendTrial, listPayments, registerPayment, setExtraBranches, suspendOrg } from "./actions";

export type BoOrg = {
  id: string; name: string; slug: string; created_at: string; contact_phone: string | null;
  phase: "trial" | "active" | "grace" | "read_only" | "canceled"; ends_at: string | null;
  plan_code: string | null; requested_plan_code: string | null; requested_at: string | null;
  branches: number; staff: number; max_branches: number | null; max_staff: number | null;
  owner_email: string | null; owner_name: string | null; sales_30d: number;
  last_payment: { paid_at: string; amount_gs: number; plan_code: string; months: number } | null; paid_total_gs: number;
};
type Plan = { code: string; name: string; priceGs: number };

const PHASE: Record<BoOrg["phase"], { label: string; cls: string }> = {
  trial: { label: "Prueba", cls: "bg-info-bg text-on-info-bg" },
  active: { label: "Activo", cls: "bg-success-bg text-on-success-bg" },
  grace: { label: "Vencido · gracia", cls: "bg-danger-bg text-on-danger-bg" },
  read_only: { label: "Solo lectura", cls: "bg-danger-bg text-on-danger-bg" },
  canceled: { label: "Suspendido", cls: "bg-neutral-bg text-on-neutral-bg" },
};
const sel = "h-10 rounded-lg border border-input bg-surface-tint px-2 text-label-lg";
const DAY = 86_400_000;

/** ¿Necesita que hagas algo? Pidió plan, está vencido o vence en 7 días. */
export function needsAttention(o: BoOrg, now = Date.now()) {
  if (o.requested_plan_code) return true;
  if (o.phase === "grace" || o.phase === "read_only") return true;
  return (o.phase === "trial" || o.phase === "active") && !!o.ends_at && new Date(o.ends_at).getTime() - now < 7 * DAY;
}

function waMessage(o: BoOrg, plans: Plan[]) {
  const end = o.ends_at ? formatDate(new Date(new Date(o.ends_at).getTime() - 1000)) : "";
  const plan = plans.find((p) => p.code === (o.requested_plan_code ?? o.plan_code))?.name;
  const hi = `Hola${o.owner_name ? ` ${o.owner_name.split(" ")[0]}` : ""}, te escribo de Glød por ${o.name}.`;
  if (o.requested_plan_code) return `${hi} Vimos que elegiste el plan ${plan}. Cuando hagas la transferencia mandanos el comprobante y lo activamos. ¡Gracias!`;
  if (o.phase === "trial") return `${hi} Tu prueba gratis dura hasta el ${end}. ¿Cómo te está yendo? ¿Te ayudo a elegir el plan?`;
  if (o.phase === "grace") return `${hi} Tu ${o.plan_code ? "plan" : "prueba"} venció el ${end}. Tenés unos días para seguir usando Glød; ¿te paso los datos para activarlo?`;
  if (o.phase === "read_only") return `${hi} Tu cuenta quedó en solo lectura. Si querés seguir usando Glød te paso los datos de pago.`;
  return `${hi} Tu plan vence el ${end}. ¿Te paso los datos para renovarlo?`;
}

export function OrgTable({ orgs, plans }: { orgs: BoOrg[]; plans: Plan[] }) {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"atencion" | "todos">("atencion");
  const base = tab === "atencion" ? orgs.filter((o) => needsAttention(o)) : orgs;
  const shown = base.filter((o) => `${o.name} ${o.slug} ${o.owner_email ?? ""} ${o.contact_phone ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" className="flex gap-1 rounded-xl border border-app-border bg-app-bg-elevated p-1">
          {(["atencion", "todos"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className={cn("h-10 rounded-lg px-4 text-label-lg", tab === t ? "bg-surface text-primary" : "text-on-app-bg")}>
              {t === "atencion" ? `Requieren atención (${orgs.filter((o) => needsAttention(o)).length})` : `Todos (${orgs.length})`}
            </button>
          ))}
        </div>
        <input aria-label="Buscar negocio" placeholder="Buscar por nombre, dirección, correo o celular" value={q} onChange={(e) => setQ(e.target.value)}
          className="h-12 flex-1 rounded-xl bg-surface px-4 text-body-md text-text-main" />
      </div>
      {shown.length === 0 ? <p className="rounded-2xl bg-surface p-6 text-center text-body-md text-text-muted">Nada por acá. 🎉</p> : null}
      <ul className="flex flex-col gap-3">
        {shown.map((o) => <OrgRow key={o.id} org={o} plans={plans} />)}
      </ul>
    </div>
  );
}

function OrgRow({ org, plans }: { org: BoOrg; plans: Plan[] }) {
  const [pending, start] = useTransition();
  const [paying, setPaying] = useState(false);
  const [history, setHistory] = useState<Awaited<ReturnType<typeof listPayments>> | null>(null);
  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => { const r = await fn(); if (r.ok) toast.success(r.message ?? "Listo"); else toast.error(r.error ?? "No se pudo."); });
  const end = org.ends_at ? formatDate(new Date(new Date(org.ends_at).getTime() - 1000)) : null;
  const wa = org.contact_phone ? `https://wa.me/${org.contact_phone}?text=${encodeURIComponent(waMessage(org, plans))}` : null;
  const planName = (c: string | null) => plans.find((p) => p.code === c)?.name ?? c;

  return (
    <li aria-label={org.name} className="flex flex-col gap-3 rounded-2xl bg-surface p-4 text-text-main">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-body-lg"><strong>{org.name}</strong> <span className="text-text-muted">/{org.slug}</span></span>
          <span className="text-label-sm text-text-muted">
            {org.owner_name ?? "Sin nombre"} · {org.owner_email ?? "sin correo"}{org.contact_phone ? ` · +${org.contact_phone}` : ""}
          </span>
          <span className="text-label-sm text-text-muted">
            Alta {formatDate(org.created_at)} · {org.branches}/{org.max_branches ?? "∞"} suc. · {org.staff}/{org.max_staff ?? "∞"} barberos · {org.sales_30d} ventas (30 d)
          </span>
        </div>
        <span className={cn("rounded-full px-3 py-1 text-label-sm", PHASE[org.phase].cls)}>
          {PHASE[org.phase].label}{org.plan_code ? ` · ${planName(org.plan_code)}` : ""}{end ? ` · ${org.phase === "trial" ? "hasta" : org.phase === "active" ? "pagado hasta" : "venció"} ${end}` : ""}
        </span>
      </div>
      {org.requested_plan_code ? (
        <p className="rounded-xl bg-info-bg px-3 py-2 text-label-lg text-on-info-bg">
          Pidió el plan {planName(org.requested_plan_code)}{org.requested_at ? ` el ${formatDate(org.requested_at)}` : ""}. Esperando comprobante.
        </p>
      ) : null}
      <p className="text-label-sm text-text-muted">
        {org.last_payment ? `Último pago: ${formatDate(org.last_payment.paid_at)} · ${formatGs(org.last_payment.amount_gs)} (${planName(org.last_payment.plan_code)}, ${org.last_payment.months} m) · Total cobrado ${formatGs(org.paid_total_gs)}` : "Sin pagos registrados"}
        {" · "}
        <button type="button" className="text-primary underline" onClick={async () => setHistory(history ? null : await listPayments(org.id))}>
          {history ? "Ocultar pagos" : "Ver pagos"}
        </button>
      </p>
      {history ? (
        <ul className="rounded-xl bg-surface-tint p-3 text-label-lg">
          {history.length === 0 ? <li className="text-text-muted">Sin pagos.</li> : history.map((p) => (
            <li key={p.id} className="flex flex-wrap justify-between gap-2 py-1">
              <span>{formatDate(p.paid_at)} · {planName(p.plan_code)} · {p.months} m · {p.method}{p.reference ? ` · ${p.reference}` : ""}</span>
              <span className="num">{formatGs(p.amount_gs)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="touch" disabled={pending} onClick={() => setPaying(true)}>Registrar pago</Button>
        {wa ? (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center gap-2 rounded-xl bg-success px-4 text-label-lg text-white">
            <MessageCircle className="size-4" /> WhatsApp
          </a>
        ) : <span className="text-label-sm text-text-muted">Sin celular cargado</span>}
        {!org.plan_code ? (
          <select aria-label={`Extender prueba de ${org.name}`} className={sel} defaultValue=""
            onChange={(e) => { const v = Number(e.target.value); e.target.value = ""; if (v) run(() => extendTrial(org.id, v)); }}>
            <option value="" disabled>Extender prueba…</option>
            {[3, 7, 14, 30].map((d) => <option key={d} value={d}>+{d} días</option>)}
          </select>
        ) : null}
        <select aria-label={`Sucursales extra para ${org.name}`} className={sel} defaultValue=""
          onChange={(e) => { const v = e.target.value; e.target.value = ""; if (v !== "") run(() => setExtraBranches(org.id, Number(v))); }}>
          <option value="" disabled>Sucursales extra…</option>
          {[0, 1, 2, 3, 5].map((n) => <option key={n} value={n}>{n === 0 ? "Sin extra" : `+${n}`}</option>)}
        </select>
        {org.phase !== "canceled" ? (
          <Button variant="ghost" size="touch" disabled={pending} onClick={() => {
            const reason = prompt(`¿Por qué suspendés ${org.name}? (el local deja de poder usar Glød)`);
            if (reason) run(() => suspendOrg(org.id, reason));
          }}>Suspender</Button>
        ) : null}
      </div>
      <PaymentDialog open={paying} onClose={() => setPaying(false)} org={org} plans={plans} />
    </li>
  );
}

function PaymentDialog({ open, onClose, org, plans }: { open: boolean; onClose: () => void; org: BoOrg; plans: Plan[] }) {
  const [pending, start] = useTransition();
  const [plan, setPlan] = useState(org.requested_plan_code ?? org.plan_code ?? plans[0]?.code ?? "starter");
  const [months, setMonths] = useState(1);
  const price = plans.find((p) => p.code === plan)?.priceGs ?? 0;
  const [amount, setAmount] = useState<number | null>(price);
  const [method, setMethod] = useState<"transfer" | "cash" | "card" | "other">("transfer");
  const [reference, setReference] = useState("");
  const recalc = (p: string, m: number) => setAmount((plans.find((x) => x.code === p)?.priceGs ?? 0) * m);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl text-text-main sm:max-w-md">
        <DialogTitle className="font-display text-headline-md uppercase">Registrar pago</DialogTitle>
        <DialogDescription>{org.name}. Activa el plan y extiende el período; si renueva el mismo plan, se suma al final.</DialogDescription>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`pay-plan-${org.id}`}>Plan</Label>
            <select id={`pay-plan-${org.id}`} className={sel} value={plan} onChange={(e) => { setPlan(e.target.value); recalc(e.target.value, months); }}>
              {plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`pay-months-${org.id}`}>Meses</Label>
            <select id={`pay-months-${org.id}`} className={sel} value={months} onChange={(e) => { setMonths(Number(e.target.value)); recalc(plan, Number(e.target.value)); }}>
              {[1, 2, 3, 6, 12].map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="col-span-2 flex flex-col gap-1">
            <Label htmlFor={`pay-amount-${org.id}`}>Monto cobrado</Label>
            <MoneyInput id={`pay-amount-${org.id}`} value={amount} onChange={setAmount} />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`pay-method-${org.id}`}>Medio</Label>
            <select id={`pay-method-${org.id}`} className={sel} value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
              <option value="transfer">Transferencia</option><option value="cash">Efectivo</option><option value="card">Tarjeta</option><option value="other">Otro</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`pay-ref-${org.id}`}>Referencia</Label>
            <Input id={`pay-ref-${org.id}`} value={reference} maxLength={120} placeholder="Nº de comprobante" onChange={(e) => setReference(e.target.value)} />
          </div>
        </div>
        <Button size="touch-lg" disabled={pending || amount === null} onClick={() => start(async () => {
          const r = await registerPayment({ orgId: org.id, plan, months, amountGs: amount ?? 0, method, reference, note: "" });
          if (r.ok) { toast.success(r.message ?? "Listo"); onClose(); } else toast.error(r.error ?? "No se pudo.");
        })}>
          Registrar {amount !== null ? formatGs(amount) : ""}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
