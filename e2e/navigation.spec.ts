import { expect, test } from "@playwright/test";
import { login, loginAt } from "./helpers";

// Menú agrupado (docs/screens.md §Navegación). Cada test corre en el viewport que corresponde.

test("dueño en computadora: menú agrupado por tarea, cierres dentro de Caja y rutas viejas redirigidas", async ({ page }, info) => {
  test.skip(info.project.name !== "escritorio", "Menú lateral: escritorio");
  await loginAt(page, "dueno@gus.test", "Casa Central");
  const menu = page.getByRole("navigation", { name: "Panel" });
  for (const group of ["Atención", "Registros", "Catálogo", "Ajustes"]) await expect(menu.getByRole("group", { name: group })).toBeVisible();
  await expect(menu.getByRole("group", { name: "Atención" }).getByRole("link")).toHaveCount(3);

  await menu.getByRole("link", { name: "Ventas" }).click();
  await expect(page).toHaveURL(/\/mostrador\/ventas$/);
  await expect(menu.getByRole("link", { name: "Ventas" })).toHaveAttribute("aria-current", "page");

  await menu.getByRole("link", { name: /^Caja/ }).click();
  await page.getByRole("navigation", { name: "Caja" }).getByRole("link", { name: "Cierres anteriores" }).click();
  await expect(page).toHaveURL(/\/mostrador\/caja\/cierres$/);
  await expect(menu.getByRole("link", { name: /^Caja/ })).toHaveAttribute("aria-current", "page");

  await page.goto("/mostrador/historial/ventas");
  await expect(page).toHaveURL(/\/mostrador\/ventas$/);
  await page.goto("/mostrador");
  await page.getByRole("link", { name: "Días anteriores" }).click();
  await expect(page.getByRole("heading", { name: "Turnos por día" })).toBeVisible();
  await expect(menu.getByRole("link", { name: /^Fila/ })).toHaveAttribute("aria-current", "page");
});

test("dueño en celular: «Más» abre todo el menú y la fila no se desborda con nombres largos", async ({ page }, info) => {
  test.skip(info.project.name !== "celular", "Barra inferior: celular");
  await login(page, "otro@otra.test");
  await page.getByRole("button", { name: "Más" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("group", { name: "Ajustes" })).toBeVisible();
  await sheet.getByRole("link", { name: "Configuración" }).click();
  await expect(page).toHaveURL(/\/panel\/configuracion$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.goto("/mostrador");
  const name = `Maximiliano Fernández de la Torre ${Date.now().toString(36).slice(-4)}`;
  await page.getByRole("button", { name: "Dar número" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nombre del cliente").fill(name);
  await dialog.getByRole("button", { name: "Dar número" }).click();
  await dialog.getByRole("button", { name: "Listo" }).click();
  const row = page.getByRole("list", { name: "Turnos en espera" }).getByRole("listitem").filter({ hasText: name.slice(0, 20) });
  await expect(row).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await expect(row.getByRole("button", { name: /^Se retiró/ })).toBeInViewport();
  await row.getByRole("button", { name: /^Se retiró/ }).click(); // deja la fila como estaba
  await expect(row).toHaveCount(0);
});

test("cajero en la tablet: pestañas Fila, Cobro, Caja, Clientes y Ventas, sin menú lateral", async ({ page }, info) => {
  test.skip(info.project.name !== "tablet", "Mostrador: tablet");
  await loginAt(page, "cajero@gus.test", "Casa Central");
  const tabs = page.getByRole("navigation", { name: "Mostrador" });
  for (const name of ["Fila", "Cobro", "Caja", "Clientes", "Ventas"]) await expect(tabs.getByRole("link", { name })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Panel" })).toHaveCount(0);
  await tabs.getByRole("link", { name: "Ventas" }).click();
  await expect(page.getByRole("heading", { name: "Ventas del día" })).toBeVisible();
});

test("dueño en computadora: el menú lateral queda montado al pasar del panel al mostrador", async ({ page }, info) => {
  test.skip(info.project.name !== "escritorio", "Menú lateral: escritorio");
  await loginAt(page, "dueno@gus.test", "Casa Central");
  await page.goto("/panel");
  const menu = page.getByRole("navigation", { name: "Panel" });
  // Marca en el nodo del DOM: si el layout se volviera a montar, el nodo nuevo no la tendría.
  await menu.evaluate((el) => { (el as HTMLElement & { __glodMark?: boolean }).__glodMark = true; });

  await menu.getByRole("link", { name: /^Fila/ }).click();
  await expect(page).toHaveURL(/\/mostrador$/);
  await expect(page.getByText("Abriendo Glød…")).toHaveCount(0);
  expect(await menu.evaluate((el) => (el as HTMLElement & { __glodMark?: boolean }).__glodMark)).toBe(true);

  await menu.getByRole("link", { name: "Servicios" }).click();
  await expect(page).toHaveURL(/\/panel\/servicios$/);
  expect(await menu.evaluate((el) => (el as HTMLElement & { __glodMark?: boolean }).__glodMark)).toBe(true);
});
