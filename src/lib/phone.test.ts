import { describe, expect, it } from "vitest";
import { formatPhone, whatsappLink } from "./phone";

describe("celulares", () => {
  it("muestra el formato local con 0 y grupos de 3", () => {
    expect(formatPhone("595981111222")).toBe("0981 111 222");
    expect(formatPhone("59521123456")).toBe("021 123 456");
  });
  it("deja los de otro país con + y los vacíos en blanco", () => {
    expect(formatPhone("5491155554444")).toBe("+5491155554444");
    expect(formatPhone(null)).toBe("");
  });
  it("arma el enlace de WhatsApp con el texto codificado", () => {
    expect(whatsappLink("595981111222", "Hola Julio")).toBe("https://wa.me/595981111222?text=Hola%20Julio");
  });
});
