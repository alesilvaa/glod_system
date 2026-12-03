"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Check, Mail, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRelative } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { PaymentDialog } from "./account-dialogs";
import { useBo } from "./client";
import { phaseInfo, type BoOrg, type Lead, type Metrics, type Plan } from "./schema";
import { formatMonth, health, STEPS, todayList, whatsappUrl, type Task } from "./tasks";
import { BarRow, HealthBadge, usageText } from "./usage";

type Props = { orgs: BoOrg[]; metrics: Metrics; leads: Lead[]; plans: Plan[] };

export function Home({ orgs, metrics: m, leads, plans }: Props) {
  const today = todayList(orgs, plans);
  const trials = orgs.filter((o) => o.phase === "trial");
  const [payingId, setPayingId] = useState<string | null>(null);
  const paying = orgs.find((o) => o.id === payingId) ?? null;
  const cards: { label: string; value: string; note: string }[] = [
    { label: "Ingreso mensual (MRR)", value: formatGs(m.mrr_gs), note: `${m.paying} ${m.paying === 1 ? "cliente paga" : "clientes pagan"}, con sus descuentos` },
    { label: "Cobrado este mes", value: formatGs(m.collected_month_gs), note: "Pagos registrados, sin los anulados" },
    { label: "Pruebas que pagaron", value: m.trials_finished ? `${m.trials_paid} de ${m.trials_finished}` : "—", note: m.trials_finished ? `${Math.round((m.trials_paid / m.trials_finished) * 100)}% de las que ya terminaron` : "Todavía no terminó ninguna" },
    { label: "No renovaron", value: String(m.lost_30d), note: "Clientes que pagaban, últimos 30 días" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl bg-surface p-4 text-text-main">
            <dt className="text-label-lg text-text-muted">{c.label}</dt>
            <dd className="num text-headline-md sm:text-headline-lg">{c.value}</dd>
            <dd className="text-label-sm text-text-muted">{c.note}</dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <section aria-label="Para hacer hoy" className="flex min-w-0 flex-col gap-3">
          <h2 className="font-display text-headline-md uppercase">Para hacer hoy ({today.length})</h2>
          {today.length === 0 ? (
            <p className="rounded-2xl bg-surface p-6 text-center text-body-md text-text-muted">Nada pendiente por ahora.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {today.map(({ org, tasks }) => <TodayRow key={org.id} org={org} tasks={tasks} plans={plans} onPay={() => setPayingId(org.id)} />)}
            </ul>
          )}
        </section>

        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Dónde se traban las pruebas" note={trials.length ? `${trials.length} ${trials.length === 1 ? "negocio en prueba" : "negocios en prueba"} ahora` : undefined}>
            {trials.length === 0 ? <p className="text-body-md text-text-muted">No hay negocios en prueba.</p> : (
              <ul className="flex flex-col gap-3">
                {STEPS.map(({ key, label }) => {
                  const done = trials.filter((o) => o.usage.steps[key]).length;
                  return <BarRow key={key} label={label} value={`${done} de ${trials.length}`} share={done / trials.length} />;
                })}
              </ul>
            )}
          </Panel>
          <Collected months={m.collected_by_month} />
          <Leads leads={leads} />
        </div>
      </div>
      {paying ? <PaymentDialog key={paying.id} open org={paying} plans={plans} onClose={() => setPayingId(null)} /> : null}
    </div>
  );
}

function Panel({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-4 rounded-2xl bg-surface p-5 text-text-main">
      <div>
        <h2 className="font-display text-headline-md uppercase">{title}</h2>
        {note ? <p className="text-label-sm text-text-muted">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}

function TodayRow({ org, tasks, plans, onPay }: { org: BoOrg; tasks: Task[]; plans: Plan[]; onPay: () => void }) {
  const bo = useBo();
  const main = tasks[0].kind;
  const wa = whatsappUrl(org, plans, main);
  const h = health(org);
  const askPayment = tasks.some((t) => t.kind === "request" || t.kind === "expired" || t.kind === "ending");
  return (
    <li aria-label={org.name} className="flex flex-col gap-3 rounded-2xl bg-surface p-4 text-text-main">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`/backoffice/negocios/${org.id}`} className="flex min-h-12 items-center text-body-lg font-semibold underline-offset-4 hover:underline">{org.name}</Link>
        {h ? <HealthBadge value={h} /> : null}
      </div>
      <ul className="-mt-2 flex flex-col gap-1">
        {tasks.map((t, i) => <li key={t.kind} className={cn("text-body-md break-words", i > 0 && "text-text-muted")}>{t.text}</li>)}
      </ul>
      <p className="text-label-sm text-text-muted">{phaseInfo(org, plans).text} · {usageText(org.usage)}</p>
      <div className="flex flex-wrap items-center gap-2">
        {wa ? (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center gap-2 rounded-xl bg-success px-4 text-label-lg text-white">
            <MessageCircle className="size-4" /> WhatsApp
          </a>
        ) : (
          <Link href={`/backoffice/negocios/${org.id}`} className="flex h-12 items-center rounded-xl border border-border-subtle px-4 text-label-lg">Cargar celular</Link>
        )}
        {askPayment ? <Button size="touch" variant="secondary" onClick={onPay}>Registrar pago</Button> : null}
        <Button size="touch" variant="ghost" disabled={bo.isPending}
          onClick={() => bo.mutate({ fn: "bo_mark_contacted", args: { _org: org.id }, done: "Contacto registrado" })}>
          <Check /> Ya lo contacté
        </Button>
      </div>
    </li>
  );
}

function Collected({ months }: { months: Metrics["collected_by_month"] }) {
  const max = Math.max(...months.map((x) => x.amount_gs), 0);
  return (
    <Panel title="Cobrado por mes" note="Últimos 6 meses">
      {max === 0 ? <p className="text-body-md text-text-muted">Todavía no hay pagos registrados.</p> : (
        <ul className="flex flex-col gap-3">
          {months.map((x) => <BarRow key={x.month} label={formatMonth(x.month)} value={formatGs(x.amount_gs)} share={x.amount_gs / max} />)}
        </ul>
      )}
    </Panel>
  );
}

function Leads({ leads }: { leads: Lead[] }) {
  return (
    <Panel title="Se registraron sin crear su negocio" note="Últimos 30 días">
      {leads.length === 0 ? <p className="text-body-md text-text-muted">Nadie por ahora.</p> : (
        <ul aria-label="Registrados sin negocio" className="divide-y divide-border-subtle">
          {leads.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3 py-2">
              <span className="flex min-w-0 flex-col">
                <span className="text-body-md break-words">{l.name ?? "Sin nombre"}</span>
                <span className="text-label-sm break-all text-text-muted">{l.email} · {formatRelative(l.created_at)}{l.confirmed ? "" : " · sin confirmar el correo"}</span>
              </span>
              <a href={`mailto:${l.email}`} aria-label={`Escribirle a ${l.email}`} className="flex size-12 shrink-0 items-center justify-center rounded-xl hover:bg-surface-tint">
                <Mail className="size-5" strokeWidth={1.75} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
