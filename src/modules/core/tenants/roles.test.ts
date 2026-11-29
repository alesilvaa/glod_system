import { describe, expect, test } from "vitest";
import { safeNext } from "./roles";

describe("safeNext", () => {
  test("permite rutas internas con query string", () => {
    expect(safeNext("/panel")).toBe("/panel");
    expect(safeNext("/panel/catalogo?tab=servicios")).toBe("/panel/catalogo?tab=servicios");
    expect(safeNext("/invitacion/abc-123")).toBe("/invitacion/abc-123");
  });

  test("rechaza redirecciones abiertas, backslashes, caracteres de control y loops", () => {
    expect(safeNext(null)).toBeNull();
    expect(safeNext("")).toBeNull();
    expect(safeNext("https://evil.com")).toBeNull();
    expect(safeNext("//evil.com")).toBeNull();
    expect(safeNext("/\\evil.com")).toBeNull();
    expect(safeNext("/panel\\evil")).toBeNull();
    expect(safeNext("/panel\r\nSet-Cookie: a=b")).toBeNull();
    expect(safeNext("/auth/callback")).toBeNull();
    expect(safeNext("/auth/callback?code=123")).toBeNull();
  });
});
