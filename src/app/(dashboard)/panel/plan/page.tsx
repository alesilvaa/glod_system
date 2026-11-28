import { Suspense } from "react";
import { ForbiddenState, LoadingState } from "@/components/states/states";
import { BILLING } from "@/config/billing";
import { formatDate } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";
import { requireContext } from "@/modules/core/tenants/context";
import { daysUntil, lastIncludedDay, limit } from "@/modules/platform/entitlements";
import { PlanCards } from "@/modules/platform/billing/components/plan-cards";
import { getPlans } from "@/modules/platform/billing/queries";
import { RequestPlanButton } from "./request-plan-button";

export const metadata = { title: "Mi plan" };

const PHASE: Record<string, { label: string; cls: string }> = {
  trial: { label: "Prueba gratis", cls: "bg-info-bg text-on-info-bg" },
  active: { label: "Activo", cls: "bg-success-bg text-on-success-bg" },
  grace: { label: "Vencido · en gracia", cls: "bg-danger-bg text-on-danger-bg" },
  read_only: { label: "Solo lectura", cls: "bg-danger-bg text-on-danger-bg" },
  canceled: { label: "Suspendido", cls: "bg-neutral-bg text-on-neutral-bg" },
};
const METHOD: Record<string, string> = { transfer: "Transferencia", cash: "Efectivo", card: "Tarjeta", other: "Otro" };

async function MyPlan() {
  const ctx = await requireContext("/panel/plan");
  if (ctx.role !== "owner") return <main className="p-6"><ForbiddenState title="Solo el dueño ve el plan" /></main>;
  const supabase = await createClient();
  const [plans, { count: branches }, { count: staff }, { data: payments }] = await Promise.all([
    getPlans(),
    supabase.from("branches").select("id", { count: "exact", head: true }).eq("org_id", ctx.org.id).eq("active", true),
    supabase.from("staff").select("id", { count: "exact", head: true }).eq("org_id", ctx.org.id).eq("active", true),
    supabase.from("platform_payments").select("id, paid_at, plan_code, months, amount_gs, method, period_end").eq("org_id", ctx.org.id).order("paid_at", { ascending: false }),
  ]);
  const ent = ctx.entitlements;
  const end = ent.endsAt;
  const phase = PHASE[ent.phase];
  const planName = (code: string | null) => plans.find((p) => p.code === code)?.name ?? code ?? "";
  const fmtLimit = (n: number) => (Number.isFinite(n) ? String(n) : "ilimitado");
  const wa = `https://wa.me/${BILLING.whatsapp}?text=${encodeURIComponent(`Hola, quiero activar Glød para ${ctx.org.name}${ent.requestedPlanCode ? ` (plan ${planName(ent.requestedPlanCode)})` : ""}. Adjunto el comprobante.`)}`;

  const detail =
    ent.phase === "trial" && end ? `Te quedan ${daysUntil(end)} días: hasta el ${formatDate(lastIncludedDay(end))} inclusive. Probás todo lo del plan Pro con los límites del Inicial.`
    : ent.phase === "active" && end ? `${planName(ent.planCode)} pagado hasta el ${formatDate(lastIncludedDay(end))} inclusive.`
    : ent.phase === "active" ? `${planName(ent.planCode)} activo.`
    : ent.phase === "grace" && ent.graceUntil ? `Venció el ${end ? formatDate(lastIncludedDay(end)) : ""}. Seguís operando hasta el ${formatDate(lastIncludedDay(ent.graceUntil))}; después queda en solo lectura.`
    : ent.phase === "read_only" ? "Podés ver y exportar tus datos. Para volver a cargar, activá un plan."
    : "La cuenta está suspendida. Escribinos para reactivarla.";

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 pb-24 lg:p-8">
      <header>
        <h1 className="font-display text-headline-lg uppercase">Mi plan</h1>
        <p className="text-body-md text-on-blue-muted">{ctx.org.name}</p>
      </header>

      <section aria-label="Estado de la cuenta" className="grid gap-4 rounded-2xl bg-surface p-5 text-text-main sm:grid-cols-[2fr_1fr_1fr]">
        <div className="flex flex-col gap-1">
          <span className={cn("self-start rounded-full px-3 py-1 text-label-sm", phase.cls)}>{phase.label}</span>
          <p className="text-body-md">{detail}</p>
          {ent.requestedPlanCode ? <p className="text-label-lg text-primary">Pediste el plan {planName(ent.requestedPlanCode)}: te lo activamos al recibir el comprobante.</p> : null}
        </div>
        <div>
          <p className="text-label-lg text-text-muted">Sucursales</p>
          <p className="num text-headline-lg">{branches ?? 0} <span className="text-body-md text-text-muted">de {fmtLimit(limit(ent, "max_branches"))}</span></p>
        </div>
        <div>
          <p className="text-label-lg text-text-muted">Barberos activos</p>
          <p className="num text-headline-lg">{staff ?? 0} <span className="text-body-md text-text-muted">de {fmtLimit(limit(ent, "max_staff"))}</span></p>
        </div>
      </section>

      <PlanCards plans={plans} currentCode={ent.phase === "active" ? ent.planCode : null}
        action={(p) => (ent.phase === "active" && ent.planCode === p.code ? null : (
          <RequestPlanButton plan={p.code} label={`Quiero el plan ${p.name}`} requested={ent.requestedPlanCode === p.code} />
        ))} />

      <section aria-labelledby="pago-title" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main">
        <h2 id="pago-title" className="font-display text-headline-md uppercase">Cómo pagar</h2>
        <p className="text-body-md">Elegí el plan, transferí y mandanos el comprobante: lo activamos en el día. Si renovás el mismo plan antes de que venza, los días se suman.</p>
        <dl className="grid gap-2 rounded-xl bg-surface-tint p-4 text-body-md sm:grid-cols-2">
          <div><dt className="text-label-sm text-text-muted">Banco</dt><dd>{BILLING.bank}</dd></div>
          <div><dt className="text-label-sm text-text-muted">Titular</dt><dd>{BILLING.accountHolder}</dd></div>
          <div><dt className="text-label-sm text-text-muted">Cuenta</dt><dd>{BILLING.accountNumber}</dd></div>
          <div><dt className="text-label-sm text-text-muted">RUC</dt><dd>{BILLING.ruc}</dd></div>
        </dl>
        <a href={wa} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center justify-center rounded-xl bg-success px-4 text-body-md text-white sm:self-start">
          Mandar comprobante por WhatsApp
        </a>
      </section>

      <section aria-labelledby="pagos-title" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main">
        <h2 id="pagos-title" className="font-display text-headline-md uppercase">Mis pagos</h2>
        {payments && payments.length > 0 ? (
          <ul className="divide-y divide-border-subtle">
            {payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-body-md">
                <span>{formatDate(p.paid_at)} · {planName(p.plan_code)} · {p.months} {p.months === 1 ? "mes" : "meses"} · {METHOD[p.method]}</span>
                <span className="num text-headline-sm">{formatGs(p.amount_gs)}</span>
                <span className="w-full text-label-sm text-text-muted">Cubre hasta el {formatDate(lastIncludedDay(new Date(p.period_end)))}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-body-md text-text-muted">Todavía no registramos pagos.</p>
        )}
      </section>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <MyPlan />
    </Suspense>
  );
}
