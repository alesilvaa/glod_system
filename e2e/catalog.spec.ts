import { expect, test } from "@playwright/test";
import { expectToast, login, loginAt } from "./helpers";

// Nombres únicos por proyecto/corrida: los tres viewports corren en paralelo sobre la misma base.
const unique = (base: string) => `${base} ${test.info().project.name} ${Date.now().toString(36)}`;

test.describe("catálogo (dueño)", () => {
  test.beforeEach(async ({ page }) => {
    await loginAt(page, "dueno@gus.test", "Casa Central");
    await page.goto("/panel/catalogo");
    await expect(page.getByRole("heading", { name: "Catálogo y equipo" })).toBeVisible();
  });

  test("crea un servicio y no deja repetir el nombre", async ({ page }) => {
    const name = unique("Afeitado");
    await page.getByRole("tab", { name: "Servicios" }).click();
    for (const attempt of [1, 2]) {
      await page.getByRole("button", { name: "Agregar servicio" }).click();
      await page.getByLabel("Nombre").fill(name);
      await page.getByLabel("Precio").fill("25000");
      await page.getByLabel("Duración (min)").fill("20");
      await page.getByRole("button", { name: "Crear servicio" }).click();
      if (attempt === 1) {
        await expectToast(page, "Servicio creado");
        await expect(page.getByRole("button", { name })).toBeVisible();
        await expect(page.getByText("Gs. 25.000").first()).toBeVisible();
      } else {
        await expectToast(page, "Ya hay un servicio con ese nombre.");
      }
    }
  });

  test("sin comisiones activadas no pide porcentajes", async ({ page }) => {
    await page.getByRole("tab", { name: "Servicios" }).click();
    await page.getByRole("button", { name: "Corte clásico" }).click();
    await expect(page.getByLabel("Nombre")).toHaveValue("Corte clásico");
    await expect(page.getByText("Comisión (%)")).toHaveCount(0);
  });

  test("crea un producto, ingresa mercadería y corrige el stock", async ({ page }) => {
    const name = unique("Shampoo");
    await page.getByRole("tab", { name: "Productos" }).click();
    await page.getByRole("button", { name: "Agregar producto" }).click();
    await page.getByLabel("Nombre").fill(name);
    await page.getByLabel("Precio de venta").fill("35000");
    await page.getByRole("button", { name: "Crear producto" }).click();
    await expectToast(page, "Producto creado");

    await page.getByRole("button", { name }).click();
    await page.getByLabel("Cantidad que entra").fill("5");
    await page.getByRole("button", { name: "Sumar al stock" }).click();
    await expectToast(page, "Stock actualizado: 5 en Casa Central.");

    await page.getByRole("radio", { name: "Corregir stock" }).click();
    await page.getByLabel("Cantidad contada en el local").fill("3");
    await page.getByRole("button", { name: "Guardar conteo" }).click();
    await expectToast(page, "Stock actualizado: 3 en Casa Central.");
    await expect(page.getByRole("region", { name: "Stock" }).getByText("3", { exact: true })).toBeVisible();
  });
});

test("el cajero no entra al catálogo del panel", async ({ page }) => {
  await login(page, "cajero@gus.test");
  await expect(page).toHaveURL(/\/mostrador$/);
  await page.goto("/panel/catalogo");
  await expect(page.getByText("No tenés permiso para ver esto")).toBeVisible();
});

test("el plan Inicial no deja pasar el límite de barberos", async ({ page }) => {
  await login(page, "otro@otra.test");
  await expect(page).toHaveURL(/\/panel$/);
  await page.goto("/panel/catalogo");
  await expect(page.getByText("3 de 3 barberos activos en tu plan")).toBeVisible();
  await page.getByRole("button", { name: "Agregar barbero" }).click();
  await expectToast(page, "Tu plan permite hasta 3 barberos activos. Desactivá uno o mejorá tu plan.");
});
