/**
 * Espera estimada (docs/architecture.md §4).
 * - Pidió "cualquiera": suma de duraciones de los que están adelante ÷ barberos atendiendo.
 * - Pidió un barbero: lo que ese barbero tiene adelante (sus pedidos + su parte de los "cualquiera").
 * Más lo que le falta al turno que el barbero está atendiendo ahora.
 * Por ahora la duración sale del servicio estimado (o 30 min); con historial se usará el promedio real.
 */
import type { QueueStaff, QueueVisit } from "./types";

export const DEFAULT_DURATION_MIN = 30;

type Input = {
  visits: QueueVisit[];
  staff: QueueStaff[];
  durationOf: (serviceId: string | null) => number;
  now: Date;
};

/** Barberos que están trabajando (no en descanso ni fuera de turno). */
function workingStaff(staff: QueueStaff[]) {
  return staff.filter((s) => s.status === "available" || s.status === "busy");
}

/** Minutos que le faltan a cada barbero para liberarse. */
function remainingByStaff({ visits, durationOf, now }: Input): Map<string, number> {
  const map = new Map<string, number>();
  for (const v of visits) {
    if (!v.served_by_staff_id) continue;
    if (v.status === "called") map.set(v.served_by_staff_id, durationOf(v.estimated_service_id));
    if (v.status === "in_service" && v.started_at) {
      const elapsed = (now.getTime() - new Date(v.started_at).getTime()) / 60_000;
      map.set(v.served_by_staff_id, Math.max(0, durationOf(v.estimated_service_id) - elapsed));
    }
  }
  return map;
}

/** Minutos estimados de espera para cada turno en espera (por id). */
export function estimateWaits(input: Input): Map<string, number> {
  const working = workingStaff(input.staff);
  const workingIds = new Set(working.map((s) => s.id));
  const barbers = Math.max(1, working.length);
  const remaining = remainingByStaff(input);
  const avgRemaining = working.reduce((sum, s) => sum + (remaining.get(s.id) ?? 0), 0) / barbers;

  const waiting = input.visits.filter((v) => v.status === "waiting").sort((a, b) => a.ticket_no - b.ticket_no);
  const result = new Map<string, number>();

  waiting.forEach((visit, index) => {
    const ahead = waiting.slice(0, index);
    const minutes = (v: QueueVisit) => input.durationOf(v.estimated_service_id);
    const anyAhead = ahead.filter((v) => v.requested_staff_id === null).reduce((s, v) => s + minutes(v), 0);

    if (visit.requested_staff_id && workingIds.has(visit.requested_staff_id)) {
      const mine = ahead.filter((v) => v.requested_staff_id === visit.requested_staff_id).reduce((s, v) => s + minutes(v), 0);
      result.set(visit.id, Math.round((remaining.get(visit.requested_staff_id) ?? 0) + mine + anyAhead / barbers));
    } else {
      // Pidió "cualquiera" (o su barbero no está trabajando): todo lo de adelante repartido.
      const specificAhead = ahead.filter((v) => v.requested_staff_id !== null).reduce((s, v) => s + minutes(v), 0);
      result.set(visit.id, Math.round(avgRemaining + (anyAhead + specificAhead) / barbers));
    }
  });

  return result;
}

/** Siguiente turno que le tocaría a un barbero (misma regla que call_next en la base). */
export function nextFor(staffId: string, visits: QueueVisit[]): QueueVisit | null {
  return (
    visits
      .filter((v) => v.status === "waiting" && (v.requested_staff_id === null || v.requested_staff_id === staffId))
      .sort((a, b) => a.ticket_no - b.ticket_no)[0] ?? null
  );
}

/** Minutos desde una fecha ISO (para "espera 12 min"). */
export function minutesSince(iso: string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000));
}
