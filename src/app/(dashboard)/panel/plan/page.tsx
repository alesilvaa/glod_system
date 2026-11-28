import { Suspense } from "react";
import { ForbiddenState, LoadingState } from "@/components/states/states";
import { BILLING } from "@/config/billing";
import { formatDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { requireContext } from "@/modules/core/tenants/context";
import { limit } from "@/modules/platform/entitlements";
import { trialDaysLeft } from "@/modules/platform/entitlements/server";
import { PlanCards } from "@/modules/platform/billing/components/plan-cards";
import { getPlans } from "@/modules/platform/billing/queries";
import { RequestPlanButton } from "./request-plan-button";

export const metadata = { title: "Mi plan" };

const STATUS: Record<string, string> = {
  trialing: "Prueba gratis", expired: "Vencido (solo lectura)", active: "Activo", canceled: "Cancelado",
};

async function MyPlan() {
  const ctx = await requireContext("/panel/plan");
  if (ctx.role !== "owner") return <main className="p-6"><ForbiddenState title="Solo el dueño ve el plan" /></main>;
  const supabase = await createClient();
  const [plans, { data: sub }, { count: branches }, { count: staff }] = await Promise.all([
    getPlans(),
    supabase.from("subscriptions").select("plan_code, requested_plan_code, current_period_end").eq("org_id", ctx.org.id).single(),
    supabase.from("branches").select("id", { count: "exact", head: true }).eq("org_id", ctx.org.id).eq("active", true),
    supabase.from("staff").select("id", { count: "exact", head: true }).eq("org_id", ctx.org.id).eq("active", true),
  ]);
  const ent = ctx.entitlements;
  const days = trialDaysLeft(ent);
  const fmtLimit = (n: number) => (Number.isFinite(n) ? String(n) : "ilimitado");
  const wa = `https://wa.me/${BILLING.whatsapp}?text=${encodeURIComponent(`Hola, quiero activar Glød para ${ctx.org.name}. Adjunto el comprobante.`)}`;

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 pb-24 lg:p-8">
      <header>
        <h1 className="font-display text-headline-lg uppercase">Mi plan</h1>
        <p className="text-body-md text-on-blue-muted">{ctx.org.name}</p>
      </header>

      <section aria-label="Estado de la cuenta" className="grid gap-4 rounded-2xl bg-surface p-5 text-text-main sm:grid-cols-3">
        <div>
          <p className="text-label-lg text-text-muted">Estado</p>
          <p className="font-display text-headline-md">{STATUS[ent.status]}</p>
          <p className="text-label-sm text-text-muted">
            {days !== null ? `Te quedan ${days} ${days === 1 ? "día" : "días"} de prueba`
              : ent.status === "active" && sub?.current_period_end ? `Pagado hasta el ${formatDate(sub.current_period_end)}`
              : ent.status === "expired" ? "Podés ver y exportar; para cargar datos activá un plan" : ""}
          </p>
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

      <PlanCards plans={plans} currentCode={ent.status === "active" ? sub?.plan_code : null}
        action={(p) => (ent.status === "active" && sub?.plan_code === p.code ? null : (
          <RequestPlanButton plan={p.code} label={`Quiero el plan ${p.name}`} requested={sub?.requested_plan_code === p.code} />
        ))} />

      <section aria-labelledby="pago-title" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main">
        <h2 id="pago-title" className="font-display text-headline-md uppercase">Cómo pagar</h2>
        <p className="text-body-md">Por ahora cobramos por transferencia. Elegí el plan, transferí y mandanos el comprobante: lo activamos en el día.</p>
        <dl className="grid gap-2 rounded-xl bg-surface-tint p-4 text-body-md sm:grid-cols-2">
          <div><dt className="text-label-sm text-text-muted">Banco</dt><dd>{BILLING.bank}</dd></div>
          <div><dt className="text-label-sm text-text-muted">Titular</dt><dd>{BILLING.accountHolder}</dd></div>
          <div><dt className="text-label-sm text-text-muted">Cuenta</dt><dd>{BILLING.accountNumber}</dd></div>
          <div><dt className="text-label-sm text-text-muted">RUC</dt><dd>{BILLING.ruc}</dd></div>
        </dl>
        <a href={wa} target="_blank" rel="noopener noreferrer"
          className="flex h-12 items-center justify-center rounded-xl bg-success px-4 text-body-md text-white sm:self-start">
          Mandar comprobante por WhatsApp
        </a>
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
