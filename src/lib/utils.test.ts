import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("no pisa el color con un tamaño de letra de Glød (ni al revés)", () => {
    expect(cn("text-label-lg", "text-primary")).toBe("text-label-lg text-primary");
    expect(cn("text-primary text-display-ticket")).toBe("text-primary text-display-ticket");
  });
  it("sí resuelve conflictos reales", () => {
    expect(cn("text-label-lg", "text-body-md")).toBe("text-body-md");
    expect(cn("text-sm", "text-[17px]")).toBe("text-[17px]");
    expect(cn("bg-surface", "bg-primary")).toBe("bg-primary");
  });
});
