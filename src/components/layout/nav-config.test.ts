import { describe, expect, it } from "vitest";
import { isNavActive, MOBILE_PRIMARY, MOBILE_PRIMARY_MANAGER, navGroups } from "./nav-config";

const hrefs = (role: "owner" | "manager", commissions = false) =>
  navGroups({ role, commissions }).flatMap((g) => g.items.map((i) => i.href));

describe("menú agrupado", () => {
  it("ordena por tarea: resumen, atención, registros, catálogo y ajustes", () => {
    expect(navGroups({ role: "owner", commissions: false }).map((g) => g.label)).toEqual([null, "Atención", "Registros", "Catálogo", "Ajustes"]);
    expect(hrefs("owner").slice(0, 6)).toEqual(["/panel", "/mostrador", "/mostrador/cobro", "/mostrador/caja", "/mostrador/clientes", "/mostrador/ventas"]);
  });

  it("configuración y plan son solo del dueño; los accesos viven en Equipo", () => {
    expect(hrefs("owner")).toEqual(expect.arrayContaining(["/panel/equipo", "/panel/configuracion", "/panel/plan"]));
    expect(hrefs("owner")).not.toContain("/panel/usuarios");
    expect(hrefs("manager")).not.toContain("/panel/configuracion");
    expect(hrefs("manager")).not.toContain("/panel/plan");
  });

  it("comisiones aparece solo si el negocio las usa", () => {
    expect(hrefs("owner")).not.toContain("/panel/comisiones");
    expect(hrefs("owner", true)).toContain("/panel/comisiones");
  });

  it("la barra del celular tiene lo del día y todo existe en el menú", () => {
    for (const h of MOBILE_PRIMARY) expect(hrefs("owner")).toContain(h);
    for (const h of MOBILE_PRIMARY_MANAGER) expect(hrefs("manager")).toContain(h);
  });

  it("el encargado opera el local: sin precios, comisiones, metas ni ajustes", () => {
    expect(hrefs("manager", true)).toEqual(["/mostrador", "/mostrador/cobro", "/mostrador/caja", "/panel",
      "/mostrador/clientes", "/mostrador/ventas", "/panel/productos", "/panel/equipo"]);
  });
});

describe("ítem activo", () => {
  const fila = { href: "/mostrador", also: ["/mostrador/historial"] };
  it("la Fila incluye sus días anteriores, pero no Cobro ni Caja", () => {
    expect(isNavActive("/mostrador", fila)).toBe(true);
    expect(isNavActive("/mostrador/historial", fila)).toBe(true);
    expect(isNavActive("/mostrador/cobro", fila)).toBe(false);
  });
  it("Caja incluye sus cierres y Resumen no se marca en otras páginas del panel", () => {
    expect(isNavActive("/mostrador/caja/cierres", { href: "/mostrador/caja" })).toBe(true);
    expect(isNavActive("/panel/catalogo", { href: "/panel" })).toBe(false);
  });
});
