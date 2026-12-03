import { describe, expect, it } from "vitest";
import { historyText, phaseInfo, type BoOrg, type Usage } from "./schema";
import { formatMonth, health, tasksFor, todayList, whatsappUrl } from "./tasks";

const plans = [{ code: "pro", name: "Pro Completo", priceGs: 199_000 }];
const now = new Date("2026-11-29T15:00:00Z");
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
const usage = (over: Partial<Usage> = {}): Usage => ({
  last_activity_at: ago(0.1), visits_7d: 40, visits_prev_7d: 40, visits_30d: 160, sales_30d: 150,
  steps: { staff: true, visit: true, cash: true, sale: true, qr: true }, ...over,
});
const org = (over: Partial<BoOrg> = {}): BoOrg => ({
  id: "1", name: "Gus", slug: "gus", created_at: ago(28), contact_phone: "595981000111",
  phase: "active", ends_at: "2026-12-29T03:00:00Z", suspended_at: null, next_contact_on: null, next_contact_note: null,
  plan_code: "pro", requested_plan_code: null, requested_at: null, branches: 1, staff: 1, max_branches: 1, max_staff: 10,
  owner_email: null, owner_name: "Gus Benítez", usage: usage(), last_contacted_at: null, last_payment: null, paid_total_gs: 0, ...over,
});
const kinds = (over: Partial<BoOrg>) => tasksFor(org(over), plans, now).map((t) => t.kind);

describe("uso", () => {
  const h = (u: Partial<Usage>, over: Partial<BoOrg> = {}) => health(org({ usage: usage(u), ...over }), now);

  it("según los días sin actividad", () => {
    expect(h({})).toBe("good");
    expect(h({ last_activity_at: ago(3.9) })).toBe("good");
    expect(h({ last_activity_at: ago(4) })).toBe("risk");
    expect(h({ last_activity_at: ago(7) })).toBe("idle");
  });

  it("una caída a menos de la mitad es riesgo, salvo con pocos turnos", () => {
    expect(h({ visits_7d: 19, visits_prev_7d: 40 })).toBe("risk");
    expect(h({ visits_7d: 20, visits_prev_7d: 40 })).toBe("good");
    expect(h({ visits_7d: 1, visits_prev_7d: 9 })).toBe("good");
  });

  it("sin actividad: recién empieza el primer día; después, nunca arrancó", () => {
    expect(h({ last_activity_at: null }, { created_at: ago(0.5) })).toBe("new");
    expect(h({ last_activity_at: null }, { created_at: ago(1) })).toBe("never");
  });

  it("no se evalúa a quien no puede operar", () => {
    expect(h({ last_activity_at: ago(20) }, { phase: "read_only" })).toBeNull();
    expect(h({ last_activity_at: ago(20) }, { phase: "canceled" })).toBeNull();
  });
});

describe("para hacer hoy", () => {
  it("al día y con uso, nada; por vencer o vencido, sí", () => {
    expect(kinds({})).toEqual([]);
    expect(kinds({ ends_at: "2026-12-03T03:00:00Z" })).toEqual(["ending"]);
    expect(kinds({ phase: "grace", ends_at: ago(1) })).toEqual(["expired"]);
    expect(kinds({ phase: "canceled", ends_at: ago(40) })).toEqual([]);
  });

  it("la prueba avisa 3 días antes; el plan pago, 7", () => {
    const trial = { phase: "trial", plan_code: null } as const;
    expect(kinds({ ...trial, ends_at: "2026-12-03T03:00:00Z" })).toEqual([]);
    expect(kinds({ ...trial, ends_at: "2026-12-02T03:00:00Z" })).toEqual(["ending"]);
    expect(kinds({ ends_at: "2026-12-06T03:00:00Z" })).toEqual(["ending"]);
    expect(kinds({ ends_at: "2026-12-07T03:00:00Z" })).toEqual([]);
  });

  it("el contacto agendado cuenta desde su día, también si está suspendido", () => {
    expect(kinds({ next_contact_on: "2026-11-30" })).toEqual([]);
    expect(kinds({ next_contact_on: "2026-11-29" })).toEqual(["contact"]);
    const suspended = { phase: "canceled", suspended_at: ago(9) } as const;
    expect(kinds(suspended)).toEqual([]);
    expect(kinds({ ...suspended, next_contact_on: "2026-11-28" })).toEqual(["contact"]);
  });

  it("junta los motivos con el más urgente primero", () => {
    expect(kinds({ phase: "trial", plan_code: null, ends_at: "2026-12-01T03:00:00Z", requested_plan_code: "pro", usage: usage({ last_activity_at: ago(8) }) }))
      .toEqual(["request", "ending", "idle"]);
  });

  it("después de contactarlo descansa 3 días", () => {
    const idle = { usage: usage({ last_activity_at: ago(10) }) };
    expect(kinds({ ...idle, last_contacted_at: ago(1) })).toEqual([]);
    expect(kinds({ ...idle, last_contacted_at: ago(3) })).toEqual(["idle"]);
  });

  it("… pero lo que pasó después de contactarlo avisa igual", () => {
    expect(kinds({ last_contacted_at: ago(1), requested_plan_code: "pro", requested_at: ago(0.5) })).toEqual(["request"]);
    expect(kinds({ last_contacted_at: ago(1), requested_plan_code: "pro", requested_at: ago(2) })).toEqual([]);
    expect(kinds({ last_contacted_at: ago(1), phase: "grace", ends_at: ago(0.5) })).toEqual(["expired"]);
    expect(kinds({ last_contacted_at: ago(1), phase: "grace", ends_at: ago(2) })).toEqual([]);
    expect(kinds({ last_contacted_at: ago(1), next_contact_on: "2026-11-29" })).toEqual(["contact"]);
  });

  it("ordena por urgencia y después por vencimiento", () => {
    const list = todayList([
      org({ id: "ok" }), org({ id: "sin-uso", usage: usage({ last_activity_at: ago(8) }) }),
      org({ id: "vence-5", ends_at: "2026-12-04T03:00:00Z" }), org({ id: "vence-2", ends_at: "2026-12-01T03:00:00Z" }),
      org({ id: "pidio", requested_plan_code: "pro" }),
    ], plans, now);
    expect(list.map((x) => x.org.id)).toEqual(["pidio", "vence-2", "vence-5", "sin-uso"]);
  });
});

it("el estado muestra el último día con servicio y distingue suspendido de cancelado", () => {
  expect(phaseInfo(org(), plans).text).toBe("Activo · Pro Completo · pagado hasta 28/12/2026");
  expect(phaseInfo(org({ phase: "canceled" }), plans).text).toContain("Cancelado");
  expect(phaseInfo(org({ phase: "canceled", suspended_at: ago(9) }), plans).text).toContain("Suspendido");
});

describe("WhatsApp", () => {
  const text = (over: Partial<BoOrg>, kind?: Parameters<typeof whatsappUrl>[2]) => decodeURIComponent(whatsappUrl(org(over), plans, kind)!);

  it("sin celular no hay enlace", () => {
    expect(whatsappUrl(org({ contact_phone: null }), plans)).toBeNull();
  });

  it("el mensaje sale del motivo", () => {
    expect(text({}, "never")).toContain("primer turno");
    expect(text({ phase: "trial" }, "idle")).not.toContain("elegir el plan");
    expect(text({}, "ending")).toContain("vence el 28/12/2026");
    expect(text({})).not.toContain("vence");
    expect(text({ suspended_at: ago(9), phase: "canceled" })).not.toContain("vence");
  });
});

it("el historial usa el nombre de la función, no su código", () => {
  const h = { id: 1, action: "bo.module_set", diff: { module: "multi_branch", enabled: true }, created_at: "", by: null };
  expect(historyText(h, plans, String)).toBe("Función «Consolidado de todas las sucursales» habilitada a mano.");
});

it("los meses se leen en español", () => {
  expect(formatMonth("2026-11")).toBe("nov 2026");
});
