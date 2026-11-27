import { describe, expect, it } from "vitest";
import { assertGs, commissionGs, formatGs, parseGs } from "./money";

describe("formatGs", () => {
  it("formatea guaraníes con punto de miles y sin decimales", () => {
    expect(formatGs(0)).toBe("Gs. 0");
    expect(formatGs(500)).toBe("Gs. 500");
    expect(formatGs(50000)).toBe("Gs. 50.000");
    expect(formatGs(1450000)).toBe("Gs. 1.450.000");
    expect(formatGs(-15000)).toBe("-Gs. 15.000");
  });

  it("acepta bigint (columnas bigint de Postgres)", () => {
    expect(formatGs(BigInt("12345678901234"))).toBe("Gs. 12.345.678.901.234");
  });

  it("rechaza floats", () => {
    expect(() => formatGs(50000.5)).toThrow(RangeError);
    expect(() => assertGs(Number.NaN)).toThrow(RangeError);
  });
});

describe("commissionGs", () => {
  it("redondea al guaraní", () => {
    expect(commissionGs(50000, 40)).toBe(20000);
    expect(commissionGs(45000, 12.5)).toBe(5625);
    expect(commissionGs(33333, 33.33)).toBe(11110);
  });
});

describe("parseGs", () => {
  it("lee lo que tipea el usuario", () => {
    expect(parseGs("50.000")).toBe(50000);
    expect(parseGs("Gs. 125.000")).toBe(125000);
    expect(parseGs("")).toBeNull();
    expect(parseGs("abc")).toBeNull();
  });
});
