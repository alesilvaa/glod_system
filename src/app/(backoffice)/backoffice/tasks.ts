import { formatDate, serviceDate } from "@/lib/dates";
import { lastDay, type BoOrg, type Plan, type Usage } from "./schema";

const DAY = 86_400_000;

// ---------------------------------------------------------------------------
// Uso
// ---------------------------------------------------------------------------
export type Health = "good" | "risk" | "idle" | "never" | "new";
export const HEALTH_LABEL: Record<Health, string> = {
  good: "Va bien", risk: "En riesgo", idle: "Sin uso", never: "Nunca arrancó", new: "Recién empieza",
};

/** 4 días: un fin de semana largo cerrado no es señal de nada. */
const RISK_DAYS = 4;
const IDLE_DAYS = 7;
/** Con menos turnos que esto, una caída a la mitad es ruido. */
const MIN_VISITS_TO_COMPARE = 10;

type HealthInput = Pick<BoOrg, "phase" | "created_at" | "usage">;

/** Qué tan vivo está el negocio. null si hoy no puede operar (solo lectura, suspendido o cancelado). */
export function health(o: HealthInput, now = new Date()): Health | null {
  if (o.phase === "read_only" || o.phase === "canceled") return null;
  const { last_activity_at, visits_7d, visits_prev_7d } = o.usage;
  if (!last_activity_at) return now.getTime() - new Date(o.created_at).getTime() < DAY ? "new" : "never";
  const idleDays = (now.getTime() - new Date(last_activity_at).getTime()) / DAY;
  if (idleDays >= IDLE_DAYS) return "idle";
  if (idleDays >= RISK_DAYS) return "risk";
  return visits_prev_7d >= MIN_VISITS_TO_COMPARE && visits_7d < visits_prev_7d / 2 ? "risk" : "good";
}

export const STEPS: { key: keyof Usage["steps"]; label: string }[] = [
  { key: "staff", label: "Cargó sus barberos" },
  { key: "visit", label: "Dio su primer turno" },
  { key: "cash", label: "Abrió la caja" },
  { key: "sale", label: "Hizo su primera venta" },
  { key: "qr", label: "Un cliente usó el QR" },
];

// ---------------------------------------------------------------------------
// Para hacer hoy
// ---------------------------------------------------------------------------
export type TaskKind = "contact" | "request" | "expired" | "ending" | "never" | "idle" | "risk";
export type Task = { kind: TaskKind; text: string };

/** Después de "Ya lo contacté", los avisos que ya estaban descansan estos días. */
const SNOOZE_DAYS = 3;
/** La prueba dura 10 días: avisar 7 antes la marcaría casi desde el principio. */
const ENDING_DAYS = { trial: 3, paid: 7 };

/** Motivos para hablarle hoy, del más urgente al menos urgente. Vacío = nada pendiente. */
export function tasksFor(o: BoOrg, plans: Plan[], now = new Date()): Task[] {
  const tasks: Task[] = [];
  const t = now.getTime();
  const contacted = o.last_contacted_at ? new Date(o.last_contacted_at).getTime() : null;
  const resting = contacted !== null && t - contacted < SNOOZE_DAYS * DAY;
  // Algo que pasó después de hablarle es nuevo: se avisa igual.
  const pending = (since: string | null) => !resting || (since !== null && new Date(since).getTime() > contacted!);

  if (o.next_contact_on && o.next_contact_on <= serviceDate(now)) {
    tasks.push({ kind: "contact", text: o.next_contact_note ? `Contacto agendado: ${o.next_contact_note}` : "Contacto agendado" });
  }
  if (o.suspended_at) return tasks;
  if (o.requested_plan_code && pending(o.requested_at)) {
    const plan = plans.find((p) => p.code === o.requested_plan_code)?.name ?? o.requested_plan_code;
    tasks.push({ kind: "request", text: `Pidió el plan ${plan}${o.requested_at ? ` el ${formatDate(o.requested_at)}` : ""}. Esperando comprobante.` });
  }
  if (o.phase === "grace" || o.phase === "read_only") {
    if (pending(o.ends_at)) {
      tasks.push({ kind: "expired", text: `${o.plan_code ? "Su plan" : "Su prueba"} venció el ${lastDay(o.ends_at)}${o.phase === "grace" ? ", todavía puede operar" : ", está en solo lectura"}` });
    }
  } else if (o.phase !== "canceled" && o.ends_at && new Date(o.ends_at).getTime() - t < ENDING_DAYS[o.plan_code ? "paid" : "trial"] * DAY && pending(null)) {
    tasks.push({ kind: "ending", text: `${o.plan_code ? "Su plan" : "Su prueba"} termina el ${lastDay(o.ends_at)}` });
  }
  const h = health(o, now);
  if (h && pending(null)) {
    if (h === "never") tasks.push({ kind: "never", text: "Todavía no dio ningún turno ni hizo ventas" });
    if (h === "idle") tasks.push({ kind: "idle", text: "No usa el sistema hace 7 días o más" });
    if (h === "risk") {
      const days = Math.floor((t - new Date(o.usage.last_activity_at!).getTime()) / DAY);
      tasks.push({ kind: "risk", text: days >= RISK_DAYS ? `No usa el sistema hace ${days} días`
        : `Bajó de ${o.usage.visits_prev_7d} a ${o.usage.visits_7d} turnos por semana` });
    }
  }
  return tasks;
}

const ORDER: TaskKind[] = ["contact", "request", "expired", "ending", "never", "idle", "risk"];

/** Negocios con algo pendiente: primero por urgencia y después por vencimiento. */
export function todayList(orgs: BoOrg[], plans: Plan[], now = new Date()): { org: BoOrg; tasks: Task[] }[] {
  return orgs
    .map((org) => ({ org, tasks: tasksFor(org, plans, now) }))
    .filter((x) => x.tasks.length > 0)
    .sort((a, b) => ORDER.indexOf(a.tasks[0].kind) - ORDER.indexOf(b.tasks[0].kind)
      || (a.org.ends_at ?? "9999").localeCompare(b.org.ends_at ?? "9999"));
}

// ---------------------------------------------------------------------------
// WhatsApp
// ---------------------------------------------------------------------------
type Target = Pick<BoOrg, "name" | "contact_phone" | "phase" | "ends_at" | "suspended_at" | "plan_code" | "requested_plan_code"> & { owner_name: string | null };

/** Enlace con un mensaje según el motivo principal (o, sin motivo, según el estado de la cuenta). */
export function whatsappUrl(o: Target, plans: Plan[], kind?: TaskKind): string | null {
  if (!o.contact_phone) return null;
  const end = lastDay(o.ends_at);
  const plan = plans.find((p) => p.code === o.requested_plan_code)?.name;
  const hi = `Hola${o.owner_name ? ` ${o.owner_name.split(" ")[0]}` : ""}, te escribo de Glød por ${o.name}.`;
  const text = o.suspended_at || kind === "contact" ? `${hi} ¿Tenés un momento para hablar?`
    : kind === "never" ? `${hi} ¿Pudiste empezar a usar el sistema? Si querés, te ayudo a dar tu primer turno.`
    : kind === "idle" || kind === "risk" ? `${hi} ¿Cómo te está yendo con el sistema? Si algo no te está funcionando, contame y te ayudo.`
    : plan ? `${hi} Vimos que elegiste el plan ${plan}. Cuando hagas la transferencia mandanos el comprobante y lo activamos. ¡Gracias!`
    : o.phase === "trial" ? `${hi} Tu prueba gratis dura hasta el ${end}. ¿Cómo te está yendo? ¿Te ayudo a elegir el plan?`
    : o.phase === "grace" ? `${hi} Tu ${o.plan_code ? "plan" : "prueba"} venció el ${end}. Tenés unos días para seguir usando Glød; ¿te paso los datos para activarlo?`
    : o.phase === "read_only" ? `${hi} Tu cuenta quedó en solo lectura. Si querés seguir usando Glød te paso los datos de pago.`
    : o.phase === "canceled" ? `${hi} Tus datos siguen guardados. Si querés volver a usar Glød, te ayudo a reactivarlo.`
    : kind === "ending" ? `${hi} Tu plan vence el ${end}. ¿Te paso los datos para renovarlo?`
    : `${hi} ¿Cómo te está yendo con el sistema?`;
  return `https://wa.me/${o.contact_phone}?text=${encodeURIComponent(text)}`;
}

/** Fecha sin hora (YYYY-MM-DD) como dd/mm/aaaa. */
export const formatDay = (iso: string) => formatDate(`${iso}T12:00:00Z`);

/** Mes (YYYY-MM) como "nov 2026". */
export function formatMonth(month: string): string {
  const d = new Date(`${month}-15T12:00:00Z`);
  const name = d.toLocaleDateString("es-PY", { month: "short", timeZone: "UTC" }).replace(".", "");
  return `${name} ${d.getUTCFullYear()}`;
}
