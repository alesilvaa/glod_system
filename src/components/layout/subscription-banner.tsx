import Link from "next/link";
import { AlertTriangle, Clock } from "lucide-react";
import { formatDayMonth } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { daysUntil, lastIncludedDay } from "@/modules/platform/entitlements";
import type { OrgEntitlements } from "@/modules/platform/entitlements/server";

/**
 * Aviso de la suscripción, siempre con fecha exacta (docs/architecture.md §8):
 * prueba (días que quedan) · gracia (rojo, hasta cuándo opera) · solo lectura · plan por vencer.
 */
export function SubscriptionBanner({ ent, isOwner }: { ent: OrgEntitlements; isOwner: boolean }) {
  const now = new Date();
  const end = ent.endsAt;
  const action = isOwner ? (
    <Link href="/panel/plan" className="shrink-0 font-semibold underline underline-offset-4">
      {ent.phase === "trial" ? "Ver planes" : "Elegir plan"}
    </Link>
  ) : null;
  const askOwner = isOwner ? "" : " Avisale al dueño.";
  const wasTrial = ent.planCode === null;

  let tone: "info" | "danger" = "info";
  let text: string | null = null;

  if (ent.phase === "trial" && end) {
    const d = daysUntil(end, now);
    text = d <= 1
      ? `Hoy es el último día de tu prueba gratis (hasta las 23:59).`
      : `Prueba gratis: te quedan ${d} días (hasta el ${formatDayMonth(lastIncludedDay(end))}).`;
    if (d <= 2) tone = "danger";
  } else if (ent.phase === "grace" && end && ent.graceUntil) {
    tone = "danger";
    text = `${wasTrial ? "Tu prueba terminó" : "Tu plan venció"} el ${formatDayMonth(lastIncludedDay(end))}. `
      + `Podés seguir usando Glød hasta el ${formatDayMonth(lastIncludedDay(ent.graceUntil))}; después queda en solo lectura.${askOwner}`;
  } else if (ent.phase === "read_only") {
    tone = "danger";
    text = `Cuenta en solo lectura: podés ver y exportar tus datos, pero no cargar nuevos.${askOwner}`;
  } else if (ent.phase === "canceled") {
    tone = "danger";
    text = `La cuenta está suspendida. Tus datos están guardados.${askOwner}`;
  } else if (ent.phase === "active" && end && daysUntil(end, now) <= 5) {
    text = `Tu plan vence el ${formatDayMonth(lastIncludedDay(end))}. Renovalo para no cortar el servicio.${askOwner}`;
  }

  if (!text) return null;
  const Icon = tone === "danger" ? AlertTriangle : Clock;
  return (
    <div role="status" aria-label="Estado de la suscripción"
      className={cn("flex items-center justify-between gap-3 px-4 py-2 text-label-lg",
        tone === "danger" ? "bg-danger text-white" : "bg-app-bg-elevated")}>
      <span className="flex items-center gap-2"><Icon className="size-4 shrink-0" strokeWidth={1.75} /> {text}</span>
      {action}
    </div>
  );
}
