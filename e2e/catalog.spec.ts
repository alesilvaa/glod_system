import { expect, test, type Page } from "@playwright/test";
import { expectToast, login, loginAt } from "./helpers";

// Nombres únicos por proyecto/corrida: los tres viewports corren en paralelo sobre la misma base.
// Mismos pasos en computadora (tabla) y celular (filas apiladas): los nombres accesibles son iguales.
const unique = (base: string) => `${base} ${test.info().project.name} ${Date.now().toString(36)}`;
const rowActions = (page: Page, name: string) => page.getByRole("button", { name: `Acciones: ${name}` });

test.describe("catálogo (dueño)", () => {
  test.beforeEach(async ({ page }) => {
    await loginAt(page, "dueno@gus.test", "Casa Central");
  });

  test("servicios: se crean en una ventana, no se repiten y se desactivan sin borrarse", async ({ page }) => {
    const name = unique("Afeitado");
    await page.goto("/panel/servicios");
    await expect(page.getByRole("heading", { name: "Servicios" })).toBeVisible();
    const dialog = page.getByRole("dialog");
    for (const attempt of [1, 2]) {
      await page.getByRole("button", { name: "Nuevo servicio" }).click();
      await dialog.getByLabel("Nombre").fill(name);
      await dialog.getByLabel("Precio").fill("25000");
      await dialog.getByLabel("Duración (min)").fill("20");
      await dialog.getByRole("button", { name: "Crear servicio" }).click();
      if (attempt === 1) {
        await expectToast(page, "Servicio creado");
        await expect(dialog).toHaveCount(0);
        await expect(page.getByRole("button", { name: `Editar ${name}` })).toBeVisible();
      } else {
        await expectToast(page, "Ya hay un servicio con ese nombre.");
        // Sigue abierta con lo cargado; cerrar con cambios pide confirmación
        await dialog.getByRole("button", { name: "Cancelar" }).click();
        await expect(dialog.getByRole("alert")).toContainText("Tenés cambios sin guardar");
        await dialog.getByRole("button", { name: "Descartar" }).click();
        await expect(dialog).toHaveCount(0);
      }
    }

    await page.getByLabel("Buscar servicio").fill(name.toUpperCase());
    await expect(page.getByRole("status").filter({ hasText: /^1 de \d+$/ })).toBeVisible();
    await rowActions(page, name).click();
    await page.getByRole("menuitem", { name: "Desactivar" }).click();
    await expectToast(page, `${name}: servicio desactivado`);
    await expect(page.getByRole("button", { name: `Editar ${name}` })).toHaveCount(0);
    await page.getByRole("combobox", { name: "Estado" }).selectOption("inactive");
    await expect(page.getByRole("button", { name: `Editar ${name}` })).toBeVisible();
  });

  test("sin comisiones activadas no pide porcentajes", async ({ page }) => {
    await page.goto("/panel/servicios");
    await expect(page.getByRole("columnheader", { name: /Comisión/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Editar Corte clásico" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Nombre")).toHaveValue("Corte clásico");
    await expect(dialog.getByText("Comisión (%)")).toHaveCount(0);
    await dialog.getByRole("button", { name: "Cancelar" }).click(); // sin cambios: cierra directo
    await expect(dialog).toHaveCount(0);
  });

  test("productos: crea, ingresa mercadería, corrige el stock y ve los movimientos", async ({ page }) => {
    const name = unique("Shampoo");
    await page.goto("/panel/productos");
    const dialog = page.getByRole("dialog");
    await page.getByRole("button", { name: "Nuevo producto" }).click();
    await dialog.getByLabel("Nombre").fill(name);
    await dialog.getByLabel("Precio de venta").fill("35000");
    await dialog.getByLabel("Costo").fill("20000");
    await dialog.getByRole("button", { name: "Crear producto" }).click();
    await expectToast(page, "Producto creado");

    await rowActions(page, name).click();
    await page.getByRole("menuitem", { name: "Ingresar mercadería" }).click();
    await dialog.getByLabel("Cantidad que entra").fill("5");
    await dialog.getByLabel("Nota (opcional)").fill("Proveedor X");
    await expect(dialog.getByRole("status")).toContainText("Va a quedar en 5");
    await dialog.getByRole("button", { name: "Sumar al stock" }).click();
    await expectToast(page, "Stock actualizado: 5 en Casa Central.");

    await rowActions(page, name).click();
    await page.getByRole("menuitem", { name: "Corregir stock" }).click();
    await dialog.getByLabel("Cantidad contada en el local").fill("3");
    await expect(dialog.getByRole("status")).toContainText("Va a quedar en 3 (−2)");
    await dialog.getByRole("button", { name: "Guardar conteo" }).click();
    await expectToast(page, "Stock actualizado: 3 en Casa Central.");

    await rowActions(page, name).click();
    await page.getByRole("menuitem", { name: "Ver movimientos" }).click();
    const moves = page.getByRole("list", { name: "Movimientos de stock" });
    await expect(moves.getByRole("listitem")).toHaveCount(2);
    await expect(moves.getByRole("listitem").first()).toContainText("Corrección de stock");
    await expect(moves.getByRole("listitem").first()).toContainText("quedó 3");
    await expect(moves.getByRole("listitem").last()).toContainText("Proveedor X");
  });

  test("equipo: editar un barbero en la ventana", async ({ page }) => {
    await page.goto("/panel/equipo");
    await expect(page.getByRole("heading", { name: "Equipo" })).toBeVisible();
    await page.getByRole("button", { name: "Editar Ragnar" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Nombre")).toHaveValue("Ragnar");
    await expect(dialog.getByRole("button", { name: "Subir foto" })).toBeVisible();
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toHaveCount(0);
  });
});

test("la dirección vieja del catálogo lleva a Servicios", async ({ page }) => {
  await loginAt(page, "dueno@gus.test", "Casa Central");
  await page.goto("/panel/catalogo");
  await expect(page).toHaveURL(/\/panel\/servicios$/);
});

test("el cajero no entra al catálogo del panel", async ({ page }) => {
  await login(page, "cajero@gus.test");
  await expect(page).toHaveURL(/\/mostrador$/);
  for (const path of ["/panel/servicios", "/panel/productos", "/panel/equipo"]) {
    await page.goto(path);
    await expect(page.getByText("No tenés permiso para ver esto")).toBeVisible();
  }
});

test("el plan Inicial no deja pasar el límite de barberos", async ({ page }) => {
  await login(page, "otro@otra.test");
  await expect(page).toHaveURL(/\/panel$/);
  await page.goto("/panel/equipo");
  await expect(page.getByText("3 de 3 barberos activos en tu plan")).toBeVisible();
  await page.getByRole("button", { name: "Nuevo barbero" }).click();
  await expectToast(page, "Tu plan permite hasta 3 barberos activos. Desactivá uno o mejorá tu plan.");
});
