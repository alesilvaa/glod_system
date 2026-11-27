import { describe, expect, it } from "vitest";
import { estimateWaits, minutesSince, nextFor } from "./estimate";
import type { QueueStaff, QueueVisit } from "./types";

const now = new Date("2026-11-27T15:00:00Z");
const staff = (id: string, status: QueueStaff["status"] = "available"): QueueStaff => ({
  id, display_name: id, chair_label: null, status, photo_url: null, user_id: null,
});
let n = 0;
const visit = (over: Partial<QueueVisit>): QueueVisit => ({
  id: `v${++n}`, ticket_no: n, customer_name: "X", status: "waiting", requested_staff_id: null,
  served_by_staff_id: null, estimated_service_id: null, created_at: now.toISOString(), called_at: null,
  started_at: null, finished_at: null, cancelled_at: null, items: [], ...over,
});
const durationOf = (id: string | null) => (id === "barba" ? 20 : 30);

describe("estimateWaits", () => {
  it("el primero con barberos libres no espera", () => {
    const v1 = visit({ ticket_no: 1 });
    const waits = estimateWaits({ visits: [v1], staff: [staff("ana"), staff("beto")], durationOf, now });
    expect(waits.get(v1.id)).toBe(0);
  });

  it("'cualquiera' reparte lo de adelante entre los barberos que trabajan", () => {
    const vs = [visit({ ticket_no: 1 }), visit({ ticket_no: 2 }), visit({ ticket_no: 3 })];
    const waits = estimateWaits({ visits: vs, staff: [staff("ana"), staff("beto"), staff("caro", "break")], durationOf, now });
    // 2 barberos trabajando (Caro en descanso): #3 tiene 60 min adelante → 30
    expect(waits.get(vs[2].id)).toBe(30);
  });

  it("quien pidió un barbero cuenta solo la fila de ese barbero más su parte de los 'cualquiera'", () => {
    const vs = [
      visit({ ticket_no: 1, requested_staff_id: "beto" }),
      visit({ ticket_no: 2, requested_staff_id: "ana" }),
      visit({ ticket_no: 3 }),
      visit({ ticket_no: 4, requested_staff_id: "ana", estimated_service_id: "barba" }),
    ];
    const waits = estimateWaits({ visits: vs, staff: [staff("ana"), staff("beto")], durationOf, now });
    // #4 (Ana): #2 de Ana (30) + mitad del #3 "cualquiera" (15) = 45; no cuenta el #1 de Beto
    expect(waits.get(vs[3].id)).toBe(45);
  });

  it("suma lo que le falta al turno en atención", () => {
    const enCurso = visit({ status: "in_service", served_by_staff_id: "ana", started_at: new Date(now.getTime() - 10 * 60_000).toISOString() });
    const v = visit({ requested_staff_id: "ana" });
    const waits = estimateWaits({ visits: [enCurso, v], staff: [staff("ana", "busy")], durationOf, now });
    expect(waits.get(v.id)).toBe(20); // 30 de duración − 10 ya hechos
  });
});

describe("nextFor", () => {
  it("toma el primero por orden de llegada entre los suyos y los 'cualquiera'", () => {
    const vs = [visit({ ticket_no: 1, requested_staff_id: "beto" }), visit({ ticket_no: 2 }), visit({ ticket_no: 3, requested_staff_id: "ana" })];
    expect(nextFor("ana", vs)?.ticket_no).toBe(2);
    expect(nextFor("beto", vs)?.ticket_no).toBe(1);
  });
});

it("minutesSince", () => {
  expect(minutesSince(new Date(now.getTime() - 12.5 * 60_000).toISOString(), now)).toBe(12);
});
