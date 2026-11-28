import { describe, expect, it } from "vitest";
import { can, canWrite, daysUntil, lastIncludedDay, limit, withinLimit, type Entitlements } from ".";

const starter: Entitlements = {
  status: "active",
  phase: "active",
  modules: new Set(["queue", "catalog", "sales", "cash", "reports", "public_queue"]),
  limits: { max_branches: 1, max_staff: 3 },
};

describe("can()", () => {
  it("usa la lista de funciones que calcula la base", () => {
    expect(can(starter, "module:queue")).toBe(true);
    expect(can(starter, "module:commissions")).toBe(false);
    expect(can({ ...starter, modules: new Set([...starter.modules, "commissions"]) }, "module:commissions")).toBe(true);
  });
  it("una cuenta cancelada no puede usar nada", () => {
    expect(can({ ...starter, phase: "canceled" }, "module:queue")).toBe(false);
  });
});

describe("canWrite()", () => {
  it("opera en prueba, activo y gracia; no en solo lectura", () => {
    expect(canWrite({ ...starter, phase: "trial" })).toBe(true);
    expect(canWrite({ ...starter, phase: "grace" })).toBe(true);
    expect(canWrite({ ...starter, phase: "read_only" })).toBe(false);
    expect(canWrite({ ...starter, phase: "canceled" })).toBe(false);
  });
});

describe("limit()", () => {
  it("lee límites; null es ilimitado y ausente es cerrado", () => {
    expect(limit(starter, "max_staff")).toBe(3);
    expect(limit({ ...starter, limits: { max_staff: null } }, "max_staff")).toBe(Infinity);
    expect(limit(starter, "max_active_tickets_per_branch")).toBe(0);
    expect(withinLimit(starter, "max_staff", 2)).toBe(true);
    expect(withinLimit(starter, "max_staff", 3)).toBe(false);
  });
});

describe("días de prueba", () => {
  // Fin: 08/12/2026 00:00 en Asunción (UTC−3) = 03:00Z
  const ends = new Date("2026-12-08T03:00:00Z");
  it("10 días el día del registro, 1 el último día, 0 al terminar", () => {
    expect(daysUntil(ends, new Date("2026-11-28T21:00:00Z"))).toBe(10); // 28/11 18:00
    expect(daysUntil(ends, new Date("2026-12-07T12:00:00Z"))).toBe(1);  // 07/12 09:00
    expect(daysUntil(ends, new Date("2026-12-08T04:00:00Z"))).toBe(0);
  });
  it("el último día incluido es el anterior a la medianoche de fin", () => {
    expect(lastIncludedDay(ends).toISOString()).toBe("2026-12-08T02:59:59.000Z"); // 07/12 23:59:59 local
  });
});
