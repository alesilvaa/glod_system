import { describe, expect, it } from "vitest";
import { deltaPct, pct } from "./types";

describe("indicadores", () => {
  it("variación contra el período anterior", () => {
    expect(deltaPct(1_450_000, 1_294_643)).toBe(12);
    expect(deltaPct(800, 1000)).toBe(-20);
    expect(deltaPct(500, 0)).toBeNull();
  });
  it("porcentaje de meta", () => {
    expect(pct(620_000, 650_000)).toBe(95);
    expect(pct(1, null)).toBeNull();
  });
});
