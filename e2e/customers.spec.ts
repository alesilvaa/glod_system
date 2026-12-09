import { expect, test, type Page } from "@playwright/test";
import { expectToast, login } from "./helpers";

// Clientes en "Otra Barbería" (la fila de Gus la usan otros tests en paralelo). Deja la fila como estaba.
test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "escritorio", "Clientes: escritorio (comparte la fila de Otra Barbería)");
});

const id = Date.now().toString(36).slice(-4);
const name = `Cliente E2E ${id}`;
const phone = `0985 ${String(Date.now()).slice(-6, -3)} ${String(Date.now()).slice(-3)}`;

async function giveNumber(page: Page, fill: (dialog: ReturnType<Page["getByRole"]>) => Promise<void>) {
  await page.getByRole("button", { name: "Dar número" }).click();
  const dialog = page.getByRole("dialog");
  await fill(dialog);
  await dialog.getByRole("button", { name: "Dar número" }).click();
  await dialog.getByRole("button", { name: "Listo" }).click();
  await expect(dialog).toHaveCount(0);
}

test("dar número con celular crea el cliente; la ficha muestra el historial y se puede editar", async ({ page }) => {
  await login(page, "otro@otra.test");
  await page.goto("/mostrador");
  await giveNumber(page, async (d) => {
    await d.getByLabel("Nombre del cliente").fill(name);
    await d.getByLabel("Celular (opcional)").fill(phone);
  });

  await page.goto("/mostrador/clientes");
  await page.getByLabel("Buscar por nombre o celular").fill(phone.replace(/\s/g, ""));
  await page.getByRole("button", { name: `Ver ficha de ${name}` }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toContainText(phone);
  await expect(sheet.getByRole("list", { name: "Historial de visitas" }).getByRole("listitem")).toHaveCount(1);
  await sheet.getByRole("button", { name: "Editar" }).click();
  await page.getByRole("dialog").getByLabel("Notas (opcional)").fill("Corte 2 a los costados");
  await page.getByRole("dialog").getByRole("button", { name: "Guardar cambios" }).click();
  await expectToast(page, "Cliente actualizado");
  await expect(page.getByRole("table", { name: "Clientes" })).toContainText("Corte 2 a los costados");
});

test("el mismo celular escrito distinto no crea otro cliente", async ({ page }) => {
  await login(page, "otro@otra.test");
  await page.goto("/mostrador/clientes");
  await page.getByRole("button", { name: "Nuevo cliente" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nombre").fill("Otro nombre");
  await dialog.getByLabel("Celular").fill(`+595 ${phone.slice(1)}`);
  await dialog.getByRole("button", { name: "Crear cliente" }).click();
  await expect(dialog.getByRole("alert")).toContainText(`Ese celular ya es de ${name}`);
  await dialog.getByRole("button", { name: "Ver ese cliente" }).click();
  await expect(page.getByRole("dialog")).toContainText(name);
});

test("al dar número se busca y se elige un cliente: usa su nombre y su celular", async ({ page }) => {
  await login(page, "otro@otra.test");
  await page.goto("/mostrador");
  await giveNumber(page, async (d) => {
    await d.getByLabel("Nombre del cliente").fill(`cliente e2e ${id}`);
    await d.getByRole("button", { name: `Usar cliente ${name}` }).click();
    await expect(d.getByRole("region", { name: "Cliente elegido" })).toContainText("1 visita");
  });
  const rows = page.getByRole("list", { name: "Turnos en espera" }).getByRole("listitem").filter({ hasText: name });
  await expect(rows).toHaveCount(2);
});

test("borrar los datos de un cliente lo deja anónimo; el barbero no entra a Clientes", async ({ page, browser }) => {
  await login(page, "otro@otra.test");
  await page.goto("/mostrador/clientes");
  await page.getByLabel("Buscar por nombre o celular").fill(name);
  await page.getByRole("button", { name: `Acciones: ${name}` }).click();
  await page.getByRole("menuitem", { name: "Borrar datos del cliente" }).click();
  await page.getByRole("dialog").getByLabel("Motivo").fill("Lo pidió el cliente");
  await page.getByRole("dialog").getByRole("button", { name: "Borrar datos del cliente" }).click();
  await expectToast(page, "Datos del cliente borrados");
  await expect(page.getByRole("button", { name: `Ver ficha de ${name}` })).toHaveCount(0);

  // Sus turnos quedan anónimos; los sacamos de la fila para dejarla como estaba.
  await page.goto("/mostrador");
  const anon = page.getByRole("list", { name: "Turnos en espera" }).getByRole("listitem").filter({ hasText: "Cliente borrado" });
  await expect(anon).toHaveCount(2);
  for (let left = 2; left > 0; left--) {
    await anon.first().getByRole("button", { name: /^Se retiró/ }).click();
    await expect(anon).toHaveCount(left - 1);
  }

  const barber = await (await browser.newContext()).newPage();
  await login(barber, "andres@gus.test");
  await barber.goto("/mostrador/clientes");
  await expect(barber.getByText("No tenés permiso para ver esto")).toBeVisible();
  await barber.context().close();
});
