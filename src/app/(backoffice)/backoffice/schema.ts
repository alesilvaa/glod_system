import { z } from "zod";
import { formatDate } from "@/lib/dates";
import { lastIncludedDay, MODULE_LABELS, type ModuleCode } from "@/modules/platform/entitlements";

export type Plan = { code: string; name: string; priceGs: number };
export type Phase = "trial" | "active" | "grace" | "read_only" | "canceled";

const str = z.string().nullable();
export const usageSchema = z.object({
  last_activity_at: str, visits_7d: z.number(), visits_prev_7d: z.number(), visits_30d: z.number(), sales_30d: z.number(),
  steps: z.object({ staff: z.boolean(), visit: z.boolean(), cash: z.boolean(), sale: z.boolean(), qr: z.boolean() }),
});
export type Usage = z.infer<typeof usageSchema>;

export const metricsSchema = z.object({
  mrr_gs: z.number(), paying: z.number(), collected_month_gs: z.number(), trials: z.number(), active: z.number(),
  grace: z.number(), read_only: z.number(), ending_7d: z.number(),
  trials_finished: z.number(), trials_paid: z.number(), lost_30d: z.number(),
  collected_by_month: z.array(z.object({ month: z.string(), amount_gs: z.number() })),
});
export type Metrics = z.infer<typeof metricsSchema>;

export const leadSchema = z.object({ id: z.string(), email: z.string(), name: str, created_at: z.string(), confirmed: z.boolean() });
export type Lead = z.infer<typeof leadSchema>;

export type BoOrg = {
  id: string; name: string; slug: string; created_at: string; contact_phone: string | null;
  phase: Phase; ends_at: string | null; suspended_at: string | null;
  next_contact_on: string | null; next_contact_note: string | null;
  plan_code: string | null; requested_plan_code: string | null; requested_at: string | null;
  branches: number; staff: number; max_branches: number | null; max_staff: number | null;
  owner_email: string | null; owner_name: string | null; usage: Usage; last_contacted_at: string | null;
  last_payment: { paid_at: string; amount_gs: number; plan_code: string; months: number } | null; paid_total_gs: number;
};

export const orgDetailSchema = z.object({
  id: z.string(), name: z.string(), slug: z.string(), contact_phone: str, created_at: z.string(),
  phase: z.enum(["trial", "active", "grace", "read_only", "canceled"]),
  plan_code: str, ends_at: str, suspended_at: str, suspend_reason: str,
  requested_plan_code: str, requested_at: str, next_contact_on: str, next_contact_note: str,
  usage: usageSchema, last_contacted_at: str,
  limits: z.array(z.object({
    key: z.enum(["max_branches", "max_staff"]), used: z.number(), value: z.number().nullable(),
    plan_value: z.number().nullable(), override: z.number().nullable(),
  })),
  modules: z.array(z.object({ code: z.string(), in_plan: z.boolean(), manual: z.boolean() })),
  branches: z.array(z.object({ id: z.string(), name: z.string(), active: z.boolean(), qr: z.boolean(), staff: z.number() })),
  members: z.array(z.object({
    id: z.string(), role: z.enum(["owner", "manager", "reception", "barber"]), email: str, name: str, last_sign_in_at: str,
  })),
  payments: z.array(z.object({
    id: z.string(), paid_at: z.string(), plan_code: z.string(), months: z.number(), amount_gs: z.number(),
    method: z.enum(["transfer", "cash", "card", "other"]), reference: str, note: str,
    period_start: z.string(), period_end: z.string(), voided_at: str, void_reason: str, restores: z.boolean(),
  })),
  notes: z.array(z.object({ id: z.string(), body: z.string(), created_at: z.string(), by: str })),
  history: z.array(z.object({
    id: z.number(), action: z.string(), diff: z.record(z.string(), z.unknown()).nullable(), created_at: z.string(), by: str,
  })),
});
export type OrgDetail = z.infer<typeof orgDetailSchema>;

export const previewSchema = z.object({
  current_ends_at: str, ends_at: str, remaining_days: z.number(), converted_days: z.number(),
  branches: z.number(), staff: z.number(), max_branches: z.number().nullable(), max_staff: z.number().nullable(),
});

export const METHOD: Record<OrgDetail["payments"][number]["method"], string> = {
  transfer: "Transferencia", cash: "Efectivo", card: "Tarjeta", other: "Otro",
};

const PHASE: Record<Phase, { label: string; cls: string }> = {
  trial: { label: "Prueba", cls: "bg-info-bg text-on-info-bg" },
  active: { label: "Activo", cls: "bg-success-bg text-on-success-bg" },
  grace: { label: "Vencido · gracia", cls: "bg-danger-bg text-on-danger-bg" },
  read_only: { label: "Solo lectura", cls: "bg-danger-bg text-on-danger-bg" },
  canceled: { label: "Cancelado", cls: "bg-neutral-bg text-on-neutral-bg" },
};

/** Último día con servicio (el vencimiento es a las 00:00 del día siguiente). */
export const lastDay = (endsAt: string | null) => (endsAt ? formatDate(lastIncludedDay(new Date(endsAt))) : "sin vencimiento");

/** "Activo · Pro Completo · pagado hasta 28/12/2026" */
export function phaseInfo(o: { phase: Phase; ends_at: string | null; suspended_at: string | null; plan_code: string | null }, plans: Plan[]) {
  const base = o.suspended_at ? { label: "Suspendido", cls: PHASE.canceled.cls } : PHASE[o.phase];
  const plan = plans.find((p) => p.code === o.plan_code)?.name ?? o.plan_code;
  const verb = o.suspended_at ? "al reactivar, hasta" : o.phase === "trial" ? "hasta" : o.phase === "active" ? "pagado hasta" : "venció";
  return { cls: base.cls, text: [base.label, plan, o.ends_at ? `${verb} ${lastDay(o.ends_at)}` : null].filter(Boolean).join(" · ") };
}

/** Texto de cada acción del historial. */
export function historyText(h: OrgDetail["history"][number], plans: Plan[], gs: (n: number) => string): string {
  const d = h.diff ?? {};
  const plan = (c: unknown) => plans.find((p) => p.code === c)?.name ?? String(c ?? "");
  const why = d.reason ? ` Motivo: ${d.reason}` : "";
  const to = typeof d.to === "string" ? ` Queda hasta ${lastDay(d.to)}.` : "";
  switch (h.action) {
    case "organization.created": return "Creó el negocio.";
    case "plan.requested": return `Pidió el plan ${plan(d.plan)}.`;
    case "bo.payment_registered": return `Pago de ${gs(Number(d.amount_gs ?? 0))}: ${plan(d.plan)}, ${d.months} ${Number(d.months) === 1 ? "mes" : "meses"}.${to}`;
    case "bo.payment_voided": return `Pago de ${gs(Number(d.amount_gs ?? 0))} anulado.${d.restored ? " La cuenta volvió a como estaba." : ""}${to}${why}`;
    case "bo.days_adjusted": return `${Number(d.days) > 0 ? "+" : "−"}${Math.abs(Number(d.days))} días.${to}${why}`;
    case "bo.trial_extended": return `Prueba extendida ${d.days} días.`;
    case "bo.plan_changed": return `Cambio de plan: ${plan(d.from_plan)} → ${plan(d.plan)}.${to}${why}`;
    case "bo.plan_activated": return `Plan ${plan(d.plan)} activado.`;
    case "bo.suspended": return `Suspendido.${why}`;
    case "bo.reactivated": return `Reactivado.${to}`;
    case "bo.request_dismissed": return `Pedido del plan ${plan(d.plan)} descartado.`;
    case "bo.org_updated": return `Datos editados${d.from_name !== d.name ? `: «${d.from_name}» → «${d.name}»` : ""}${d.phone_changed ? " (cambió el celular)" : ""}.`;
    case "bo.limit_set": return `Límite de ${d.key === "max_staff" ? "barberos" : "sucursales"}: ${d.value === null ? "el del plan" : d.value}.`;
    case "bo.extra_branches": return `Sucursales extra: ${d.extra}.`;
    case "bo.module_set": return `Función «${MODULE_LABELS[d.module as ModuleCode] ?? d.module}» ${d.enabled ? "habilitada a mano" : "según el plan"}.`;
    case "bo.contacted": return "Contactado.";
    case "bo.recovery_requested": return "Se pidió un correo para crear una clave nueva.";
    default: return h.action;
  }
}
