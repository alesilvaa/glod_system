import { describe, expect, it } from "vitest";
import { can, canWrite, limit, withinLimit, type Entitlements } from ".";

const starter: Entitlements = {
  status: "active",
  modules: new Set(),
  limits: { max_branches: 1, max_staff: 3 },
};

describe("can()", () => {
  it("el core está siempre activo, en cualquier plan", () => {
    for (const m of ["queue", "sales", "inventory", "cash", "commissions", "reports", "goals", "public_queue"] as const) {
      expect(can(starter, `module:${m}`)).toBe(true);
    }
  });

  it("los add-ons dependen de org_modules", () => {
    expect(can(starter, "module:notifications")).toBe(false);
    expect(can(starter, "module:appointments")).toBe(false);
    expect(can({ ...starter, modules: new Set(["appointments"]) }, "module:appointments")).toBe(true);
  });

  it("una cuenta cancelada no puede usar nada", () => {
    expect(can({ ...starter, status: "canceled" }, "module:queue")).toBe(false);
  });
});

describe("canWrite()", () => {
  it("expired queda en solo lectura", () => {
    expect(canWrite({ ...starter, status: "trialing" })).toBe(true);
    expect(canWrite({ ...starter, status: "expired" })).toBe(false);
  });
});

describe("limit()", () => {
  it("lee límites; null es ilimitado y ausente es cerrado", () => {
    expect(limit(starter, "max_staff")).toBe(3);
    expect(limit({ ...starter, limits: { max_staff: null } }, "max_staff")).toBe(Infinity);
    expect(limit(starter, "max_active_tickets_per_branch")).toBe(0);
  });

  it("withinLimit permite agregar hasta el tope", () => {
    expect(withinLimit(starter, "max_staff", 2)).toBe(true);
    expect(withinLimit(starter, "max_staff", 3)).toBe(false);
  });
});
