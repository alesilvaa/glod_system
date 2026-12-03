"use client";

import { useState, useTransition, type ReactNode } from "react";
import { ExternalLink, KeyRound, MessageCircle, X } from "lucide-react";
import { toast } from "sonner";
import { ReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { formatDate, formatDayTime, formatRelative, serviceDate } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { ROLE_LABELS } from "@/modules/core/tenants";
import { MODULE_LABELS, type ModuleCode } from "@/modules/platform/entitlements";
import { DaysDialog, field, PaymentDialog, PlanDialog } from "../../account-dialogs";
import { sendRecovery } from "../../actions";
import { useBo } from "../../client";
import { historyText, lastDay, METHOD, phaseInfo, type OrgDetail, type Plan } from "../../schema";
import { health, whatsappUrl } from "../../tasks";
import { HealthBadge, StepList, usageText } from "../../usage";

type Props = { org: OrgDetail; plans: Plan[] };

export function OrgDetailView({ org, plans }: Props) {
  const owner = org.members.find((m) => m.role === "owner");
  const wa = whatsappUrl({ ...org, owner_name: owner?.name ?? null }, plans);
  const status = phaseInfo(org, plans);
  const h = health(org);
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-display text-headline-lg break-words uppercase">{org.name}</h1>
          <p className="text-body-md text-on-blue-muted">Alta {formatDate(org.created_at)} · {usageText(org.usage)}</p>
          <div className="flex flex-wrap gap-2">
            <span className={cn("rounded-full px-3 py-1 text-label-sm", status.cls)}>{status.text}</span>
            {h ? <HealthBadge value={h} /> : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/b/${org.slug}`} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center gap-2 rounded-xl border border-app-border px-4 text-label-lg hover:bg-app-bg-elevated">
            <ExternalLink className="size-4" /> Página pública
          </a>
          {wa ? (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center gap-2 rounded-xl bg-success px-4 text-label-lg text-white">
              <MessageCircle className="size-4" /> WhatsApp
            </a>
          ) : null}
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="flex min-w-0 flex-col gap-6">
          <Account org={org} plans={plans} />
          <Payments org={org} plans={plans} />
          <Members org={org} />
          <History org={org} plans={plans} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <FollowUp key={`${org.next_contact_on}|${org.next_contact_note}`} org={org} />
          <Notes org={org} />
          <Usage org={org} />
          <Profile key={`${org.name}|${org.contact_phone}`} org={org} />
          <Limits org={org} />
          <Modules org={org} />
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-4 rounded-2xl bg-surface p-5 text-text-main">
      <h2 className="font-display text-headline-md uppercase">{title}</h2>
      {children}
    </section>
  );
}

function Account({ org, plans }: Props) {
  const bo = useBo();
  const [dialog, setDialog] = useState<"pay" | "plan" | "days" | "suspend" | null>(null);
  const close = () => setDialog(null);
  const suspended = org.suspended_at !== null;
  const requested = plans.find((p) => p.code === org.requested_plan_code)?.name;
  const items: [string, string][] = [
    ["Plan", plans.find((p) => p.code === org.plan_code)?.name ?? (org.plan_code ? org.plan_code : "Prueba gratis")],
    [suspended ? "Al reactivar, hasta" : org.phase === "trial" || org.phase === "active" ? "Último día" : "Venció el", lastDay(org.ends_at)],
  ];
  return (
    <Section title="Plan y cuenta">
      {suspended ? (
        <p className="rounded-xl bg-danger-bg px-4 py-3 text-body-md text-on-danger-bg">
          Suspendido el {formatDate(org.suspended_at!)}{org.suspend_reason ? `: ${org.suspend_reason}` : ""}. Si le quedaban días, se los devolvemos al reactivar.
        </p>
      ) : null}
      {requested ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-info-bg px-4 py-2 text-on-info-bg">
          <span className="text-body-md">Pidió el plan {requested}{org.requested_at ? ` el ${formatDate(org.requested_at)}` : ""}.</span>
          <Button variant="ghost" size="touch" disabled={bo.isPending}
            onClick={() => bo.mutate({ fn: "bo_dismiss_request", args: { _org: org.id }, done: "Pedido descartado" })}>Descartar</Button>
        </div>
      ) : null}
      <dl className="grid gap-3 sm:grid-cols-2">
        {items.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-surface-tint p-4"><dt className="text-label-sm text-text-muted">{k}</dt><dd className="num text-headline-md">{v}</dd></div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button size="touch" onClick={() => setDialog("pay")}>Registrar pago</Button>
        {org.phase === "active" ? <Button size="touch" variant="secondary" onClick={() => setDialog("plan")}>Cambiar plan</Button> : null}
        <Button size="touch" variant="secondary" onClick={() => setDialog("days")}>Dar o quitar días</Button>
        {suspended ? (
          <Button size="touch" variant="secondary" disabled={bo.isPending}
            onClick={() => bo.mutate({ fn: "bo_reactivate", args: { _org: org.id }, done: "Negocio reactivado" })}>Reactivar</Button>
        ) : (
          <Button size="touch" variant="ghost" className="text-danger" onClick={() => setDialog("suspend")}>Suspender</Button>
        )}
      </div>
      {/* Se montan al abrir: siempre arrancan con los datos actuales. */}
      {dialog === "pay" ? <PaymentDialog open org={org} plans={plans} onClose={close} /> : null}
      {dialog === "plan" ? <PlanDialog open org={org} plans={plans} onClose={close} /> : null}
      {dialog === "days" ? <DaysDialog open org={org} canRemove={!suspended} onClose={close} /> : null}
      <ReasonDialog key={dialog === "suspend" ? "on" : "off"} open={dialog === "suspend"} title="Suspender negocio" placeholder="Ej. Pidió una pausa"
        description={`${org.name} deja de poder usar Glød, también su QR y su TV. No pierde datos ni días.`} pending={bo.isPending} onClose={close}
        onConfirm={(reason) => bo.mutate({ fn: "bo_suspend", args: { _org: org.id, _reason: reason }, done: "Negocio suspendido" }, { onSuccess: close })} />
    </Section>
  );
}

function Payments({ org, plans }: Props) {
  const bo = useBo();
  const [voiding, setVoiding] = useState<OrgDetail["payments"][number] | null>(null);
  const total = org.payments.filter((p) => !p.voided_at).reduce((n, p) => n + p.amount_gs, 0);
  return (
    <Section title="Pagos">
      {org.payments.length === 0 ? <p className="text-body-md text-text-muted">Todavía no pagó nada.</p> : (
        <>
          <p className="text-body-md text-text-muted">Total cobrado: <strong className="num text-text-main">{formatGs(total)}</strong></p>
          <ul aria-label="Pagos" className="divide-y divide-border-subtle">
            {org.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3">
                <span className={cn("flex min-w-0 flex-1 basis-60 flex-col", p.voided_at && "opacity-60")}>
                  <span className="text-body-md">
                    {formatDate(p.paid_at)} · {plans.find((x) => x.code === p.plan_code)?.name ?? p.plan_code} · {p.months} {p.months === 1 ? "mes" : "meses"}
                  </span>
                  <span className="text-label-sm break-words text-text-muted">
                    {p.voided_at ? `Anulado: ${p.void_reason}` : [`Cubre ${formatDate(p.period_start)} al ${lastDay(p.period_end)}`, METHOD[p.method], p.reference, p.note].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className={cn("num text-headline-sm", p.voided_at && "line-through opacity-60")}>{formatGs(p.amount_gs)}</span>
                {!p.voided_at ? (
                  <Button variant="ghost" size="touch" aria-label={`Anular pago de ${formatGs(p.amount_gs)}`} onClick={() => setVoiding(p)}>Anular</Button>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}
      <ReasonDialog key={voiding?.id ?? "none"} open={voiding !== null} title="Anular pago" placeholder="Ej. Era de otro negocio" pending={bo.isPending}
        description={!voiding ? "" : voiding.restores
          ? `${formatGs(voiding.amount_gs)} deja de contar y la cuenta vuelve a como estaba antes de este pago (plan, vencimiento y suspensión, si la tenía).`
          : `${formatGs(voiding.amount_gs)} deja de contar. El plan y el vencimiento no cambian, porque hubo cambios después de este pago. Si hace falta, corregilos con «Dar o quitar días» o «Cambiar plan».`}
        onClose={() => setVoiding(null)}
        onConfirm={(reason) => voiding && bo.mutate({
          fn: "bo_void_payment", args: { _payment: voiding.id, _reason: reason, _expect_restore: voiding.restores }, done: "Pago anulado",
        }, { onSettled: () => setVoiding(null) })} />
    </Section>
  );
}

function Members({ org }: { org: OrgDetail }) {
  const [pending, start] = useTransition();
  return (
    <Section title="Usuarios">
      <ul aria-label="Usuarios" className="divide-y divide-border-subtle">
        {org.members.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span className="flex min-w-0 flex-1 basis-60 flex-col">
              <span className="text-body-md">{m.name ?? "Sin nombre"} · {ROLE_LABELS[m.role]}</span>
              <span className="text-label-sm break-all text-text-muted">{m.email} · Último ingreso: {formatRelative(m.last_sign_in_at)}</span>
            </span>
            <Button variant="ghost" size="touch" disabled={pending} aria-label={`Mandar enlace de clave a ${m.email}`}
              onClick={() => start(async () => {
                const r = await sendRecovery(m.id);
                if (r.ok) toast.success(r.message); else toast.error(r.error);
              })}>
              <KeyRound /> Enviar enlace de clave
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function History({ org, plans }: Props) {
  return (
    <Section title="Historial de la cuenta">
      {org.history.length === 0 ? <p className="text-body-md text-text-muted">Sin movimientos.</p> : (
        <ul aria-label="Historial" className="divide-y divide-border-subtle">
          {org.history.map((h) => (
            <li key={h.id} className="flex flex-col py-3">
              <span className="text-body-md break-words">{historyText(h, plans, formatGs)}</span>
              <span className="text-label-sm text-text-muted">{formatDayTime(h.created_at)}{h.by ? ` · ${h.by}` : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function FollowUp({ org }: { org: OrgDetail }) {
  const bo = useBo();
  const [on, setOn] = useState(org.next_contact_on ?? "");
  const [note, setNote] = useState(org.next_contact_note ?? "");
  return (
    <Section title="Próximo contacto">
      <p className="text-body-md text-text-muted">Último contacto: {formatRelative(org.last_contacted_at)}</p>
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (on) bo.mutate({ fn: "bo_set_next_contact", args: { _org: org.id, _on: on, _note: note }, done: "Contacto agendado" }); }}>
        <div className="flex flex-col gap-1">
          <Label htmlFor="next-on">Fecha</Label>
          <input id="next-on" type="date" min={serviceDate()} className={field} value={on} onChange={(e) => setOn(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="next-note">Para qué</Label>
          <Input id="next-note" className={field} maxLength={200} value={note} placeholder="Ej. Ver si usó la caja" onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="touch" disabled={!on || bo.isPending}>Agendar</Button>
          <Button type="button" size="touch" variant="secondary" disabled={bo.isPending}
            onClick={() => bo.mutate({ fn: "bo_mark_contacted", args: { _org: org.id, _clear: true }, done: "Contacto registrado" })}>Ya lo contacté</Button>
        </div>
      </form>
    </Section>
  );
}

function Notes({ org }: { org: OrgDetail }) {
  const bo = useBo();
  const [body, setBody] = useState("");
  return (
    <Section title="Notas internas">
      <form className="flex flex-col gap-2" onSubmit={(e) => {
        e.preventDefault();
        bo.mutate({ fn: "bo_add_note", args: { _org: org.id, _body: body }, done: "Nota guardada" }, { onSuccess: () => setBody("") });
      }}>
        <textarea aria-label="Nota nueva" rows={3} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)}
          placeholder="Solo las ve el equipo de Glød" className="w-full rounded-xl border border-input bg-surface-tint p-3 text-body-md" />
        <Button type="submit" size="touch" className="self-start" disabled={body.trim().length < 2 || bo.isPending}>Guardar nota</Button>
      </form>
      {org.notes.length ? (
        <ul aria-label="Notas" className="flex flex-col gap-2">
          {org.notes.map((n) => (
            <li key={n.id} className="flex items-start gap-2 rounded-xl bg-neutral-bg py-2 pr-1 pl-4">
              <span className="flex min-w-0 flex-1 flex-col py-1">
                <span className="text-body-md break-words whitespace-pre-wrap">{n.body}</span>
                <span className="text-label-sm text-text-muted">{formatDayTime(n.created_at)}{n.by ? ` · ${n.by}` : ""}</span>
              </span>
              <Button variant="ghost" size="icon-touch" aria-label="Quitar nota" disabled={bo.isPending}
                onClick={() => bo.mutate({ fn: "bo_hide_note", args: { _note: n.id }, done: "Nota quitada" })}><X /></Button>
            </li>
          ))}
        </ul>
      ) : null}
    </Section>
  );
}

function Usage({ org }: { org: OrgDetail }) {
  return (
    <Section title="Uso y sucursales">
      <dl className="grid grid-cols-2 gap-3">
        {[["Turnos (7 días)", org.usage.visits_7d], ["7 días anteriores", org.usage.visits_prev_7d], ["Turnos (30 días)", org.usage.visits_30d], ["Ventas (30 días)", org.usage.sales_30d]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-surface-tint p-3"><dt className="text-label-sm text-text-muted">{k}</dt><dd className="num text-headline-md">{v}</dd></div>
        ))}
      </dl>
      <h3 className="text-label-lg">Primeros pasos</h3>
      <StepList steps={org.usage.steps} />
      <h3 className="text-label-lg">Sucursales</h3>
      <ul aria-label="Sucursales" className="divide-y divide-border-subtle">
        {org.branches.map((b) => (
          <li key={b.id} className="flex items-center justify-between gap-3 py-3 text-body-md">
            <span>{b.name}{b.active ? "" : " (inactiva)"}</span>
            <span className="text-label-sm text-text-muted">{b.staff} {b.staff === 1 ? "barbero" : "barberos"} · QR {b.qr ? "activo" : "apagado"}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Profile({ org }: { org: OrgDetail }) {
  const bo = useBo();
  const [name, setName] = useState(org.name);
  const [phone, setPhone] = useState(org.contact_phone ?? "");
  const changed = name.trim() !== org.name || phone.trim() !== (org.contact_phone ?? "");
  return (
    <Section title="Datos">
      <form className="flex flex-col gap-3" onSubmit={(e) => {
        e.preventDefault();
        bo.mutate({ fn: "bo_update_org", args: { _org: org.id, _name: name, _contact_phone: phone }, done: "Datos guardados" });
      }}>
        <div className="flex flex-col gap-1">
          <Label htmlFor="org-name">Nombre del negocio</Label>
          <Input id="org-name" className={field} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="org-phone">Celular de contacto</Label>
          <Input id="org-phone" type="tel" inputMode="tel" className={field} value={phone} placeholder="0981 123 456" onChange={(e) => setPhone(e.target.value)} />
        </div>
        <p className="text-label-sm text-text-muted">La dirección /b/{org.slug} no se cambia: está en sus carteles QR.</p>
        <Button type="submit" size="touch" className="self-start" disabled={!changed || name.trim().length < 2 || bo.isPending}>Guardar datos</Button>
      </form>
    </Section>
  );
}

function Limits({ org }: { org: OrgDetail }) {
  return (
    <Section title="Límites">
      {org.limits.map((l) => <LimitRow key={`${l.key}-${l.override}-${l.plan_value}`} orgId={org.id} limit={l} />)}
    </Section>
  );
}

function LimitRow({ orgId, limit: l }: { orgId: string; limit: OrgDetail["limits"][number] }) {
  const bo = useBo();
  const label = l.key === "max_staff" ? "Barberos" : "Sucursales";
  const [value, setValue] = useState(String(l.override ?? ""));
  const n = Number(value);
  const valid = value !== "" && Number.isInteger(n) && n > (l.plan_value ?? 0) && n <= 200 && n !== l.override;
  const set = (v: number | null, done: string) =>
    bo.mutate({ fn: "bo_set_limit", args: { _org: orgId, _key: l.key, _value: v as number }, done });
  return (
    <div className="flex flex-col gap-2">
      <p className="text-body-md">
        <strong>{label}:</strong> usa {l.used} de {l.value ?? "sin tope"}
        <span className="text-text-muted"> · el plan da {l.plan_value ?? "sin tope"}</span>
      </p>
      {l.plan_value !== null ? (
        <div className="flex flex-wrap gap-2">
          <Input type="number" inputMode="numeric" min={l.plan_value + 1} max={200} aria-label={`Ampliar ${label.toLowerCase()} a`} placeholder={`Más de ${l.plan_value}`}
            className={cn(field, "w-36")} value={value} onChange={(e) => setValue(e.target.value)} />
          <Button size="touch" variant="secondary" aria-label={`Ampliar ${label.toLowerCase()}`} disabled={!valid || bo.isPending} onClick={() => set(n, "Límite ampliado")}>Ampliar</Button>
          {l.override !== null ? <Button size="touch" variant="ghost" disabled={bo.isPending} onClick={() => set(null, "Vuelve al límite del plan")}>Usar el del plan</Button> : null}
        </div>
      ) : null}
    </div>
  );
}

function Modules({ org }: { org: OrgDetail }) {
  const bo = useBo();
  return (
    <Section title="Funciones">
      <ul aria-label="Funciones" className="divide-y divide-border-subtle">
        {org.modules.map((m) => {
          const label = MODULE_LABELS[m.code as ModuleCode] ?? m.code;
          return (
            <li key={m.code}>
              <label className="flex min-h-14 items-center justify-between gap-3 py-2">
                <span className="flex flex-col">
                  <span className="text-body-md">{label}</span>
                  <span className="text-label-sm text-text-muted">
                    {m.in_plan ? `Incluida en ${org.plan_code ? "su plan" : "la prueba"}${m.manual ? " y habilitada a mano" : ""}` : m.manual ? "Habilitada a mano" : "No incluida"}
                  </span>
                </span>
                {/* Si ya viene en el plan no hay nada que habilitar; solo se puede quitar lo agregado a mano. */}
                <Switch aria-label={label} checked={m.in_plan || m.manual} disabled={bo.isPending || (m.in_plan && !m.manual)}
                  onCheckedChange={() => bo.mutate({
                    fn: "bo_set_module", args: { _org: org.id, _module: m.code, _enabled: !m.manual }, done: m.manual ? "Vuelve a lo que dice el plan" : "Función habilitada",
                  })} />
              </label>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
