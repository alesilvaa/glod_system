import { describe, expect, it } from "vitest";
import { formatDate, formatDayMonth, formatDayTime, formatTime, formatWait, serviceDate, shiftDay } from "./dates";

describe("fechas en America/Asuncion", () => {
  // 2026-11-26 02:30 UTC = 25/11 23:30 en Asunción (UTC-3)
  const lateNight = new Date("2026-11-26T02:30:00Z");

  it("hora 24 h y fecha dd/mm en la zona del negocio", () => {
    expect(formatTime(lateNight)).toBe("23:30");
    expect(formatDayMonth(lateNight)).toBe("25/11");
    expect(formatDate(lateNight)).toBe("25/11/2026");
  });

  it("el día de servicio (reinicio de numeración) usa la zona del negocio, no UTC", () => {
    expect(serviceDate(lateNight)).toBe("2026-11-25");
    expect(serviceDate(new Date("2026-11-26T03:00:00Z"))).toBe("2026-11-26");
  });
});

describe("días", () => {
  it("shiftDay cruza meses y años", () => {
    expect(shiftDay("2026-11-30", 1)).toBe("2026-12-01");
    expect(shiftDay("2027-01-01", -1)).toBe("2026-12-31");
  });
  it("formatDayTime usa la zona del negocio", () => {
    expect(formatDayTime("2026-11-26T02:30:00Z")).toBe("25/11 · 23:30");
  });
});

describe("formatWait", () => {
  it("muestra rangos aproximados", () => {
    expect(formatWait(0)).toBe("Enseguida");
    expect(formatWait(2)).toBe("aprox. 5 min");
    expect(formatWait(23)).toBe("aprox. 25 min");
    expect(formatWait(70)).toBe("aprox. 1 h 10 min");
    expect(formatWait(120)).toBe("aprox. 2 h");
  });
});

describe("formatRelative", () => {
  const now = new Date("2026-11-28T18:00:00Z"); // 28/11 15:00 en Asunción
  it("dice hace cuánto fue, en días calendario de Asunción", async () => {
    const { formatRelative } = await import("./dates");
    expect(formatRelative(null, now)).toBe("nunca");
    expect(formatRelative(new Date("2026-11-28T17:55:00Z"), now)).toBe("hace 5 min");
    expect(formatRelative(new Date("2026-11-28T14:00:00Z"), now)).toBe("hace 4 h");
    expect(formatRelative(new Date("2026-11-27T23:00:00Z"), now)).toBe("ayer");
    expect(formatRelative(new Date("2026-11-24T15:00:00Z"), now)).toBe("hace 4 días");
    expect(formatRelative(new Date("2026-11-10T15:00:00Z"), now)).toBe("10/11");
  });
});
