import { expect, test } from "@playwright/test";
import { PASSWORD, expectToast, lastEmailLink, login, loginAt } from "./helpers";

// Crea negocios y usuarios nuevos (nombres únicos). Corre en serie en escritorio.
test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "escritorio", "Onboarding y backoffice se prueban en escritorio");
});

const id = Date.now().toString(36);
const ownerEmail = `duenho.${id}@test.local`;
const bizName = `Barbería E2E ${id}`;

test("un negocio nuevo se registra, arma su equipo y queda en prueba de 10 días", async ({ page }) => {
  await page.goto("/empezar");
  await page.getByLabel("Tu nombre").fill("Dueño E2E");
  await page.getByLabel("Correo electrónico").fill(ownerEmail);
  await page.getByLabel("Contraseña (mínimo 8)").fill(PASSWORD);
  await page.getByRole("button", { name: "Crear cuenta gratis" }).click();

  await expect(page).toHaveURL(/\/empezar\/negocio$/);
  await page.getByLabel("Nombre del negocio").fill(bizName);
  await expect(page.getByLabel("Dirección para tus clientes")).toHaveValue(`barberia-e2e-${id}`);
  await page.getByRole("button", { name: "Crear mi negocio" }).click();

  await expect(page).toHaveURL(/\/empezar\/equipo$/);
  await page.getByLabel("Barbero 1").fill("Lito");
  await page.getByRole("button", { name: "Guardar y abrir el mostrador" }).click();
  await expect(page).toHaveURL(/\/mostrador$/);
  await expect(page.getByText(`${bizName} · Casa Central · Dueño`).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Te quedan 10 días de prueba gratis.")).toBeVisible();
  await expect(page.getByRole("article", { name: "Lito" })).toBeVisible();

  await page.goto("/panel/plan");
  await page.getByRole("button", { name: "Quiero el plan Pro Completo" }).click();
  await expectToast(page, "Te esperamos con el comprobante");
});

test("el backoffice ve el pedido y activa el plan", async ({ page, browser }) => {
  await login(page, "admin@glod.test");
  await expect(page).toHaveURL(/\/backoffice$/);
  const row = page.getByRole("listitem", { name: bizName });
  await expect(row).toContainText("Pidió el plan pro");
  await row.getByRole("button", { name: "Activar plan" }).click();
  await expectToast(page, "Plan activado por 1 mes");
  await expect(row).toContainText("Activo · pro");

  const owner = await (await browser.newContext()).newPage();
  await login(owner, ownerEmail);
  await owner.goto("/panel/plan");
  await expect(owner.getByRole("region", { name: "Estado de la cuenta" })).toContainText("Activo");
  await expect(owner.getByText("Te quedan")).toHaveCount(0);
  await owner.context().close();
});

test("un dueño no entra al backoffice", async ({ page }) => {
  await loginAt(page, "dueno@gus.test", "Casa Central");
  await page.goto("/backoffice");
  await expect(page.getByText("Solo para el equipo de Glød")).toBeVisible();
});

test("el dueño invita por correo y la persona entra con su rol", async ({ page, browser }) => {
  const invitee = `cajera.${id}@test.local`;
  await loginAt(page, "dueno@gus.test", "Casa Central");
  await page.goto("/panel/usuarios");
  await page.getByLabel("Correo", { exact: true }).fill(invitee);
  await page.getByLabel("Rol", { exact: true }).selectOption("reception");
  await page.getByLabel("Sucursal", { exact: true }).selectOption({ label: "Lambaré" });
  await page.getByRole("button", { name: "Mandar invitación" }).click();
  await expectToast(page, `Invitación enviada a ${invitee}`);
  await expect(page.getByRole("region", { name: "Invitaciones pendientes" })).toContainText(invitee);

  const link = await lastEmailLink(invitee);
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(link);
  await expect(guest).toHaveURL(/\/invitacion\//);
  await expect(guest.getByText("Te sumás a Gus Peluquería como Cajero")).toBeVisible();
  await guest.getByLabel("Elegí tu contraseña (mínimo 8)").fill(PASSWORD);
  await guest.getByRole("button", { name: "Unirme al equipo" }).click();
  await expect(guest).toHaveURL(/\/mostrador$/);
  await expect(guest.getByText("Gus Peluquería · Lambaré · Cajero").filter({ visible: true })).toBeVisible();
  await guest.context().close();

  await page.reload();
  await expect(page.getByRole("region", { name: "Equipo (6)" })).toContainText(invitee);
  await expect(page.getByRole("region", { name: "Invitaciones pendientes" })).toHaveCount(0);
});

test("activar comisiones muestra el porcentaje en el catálogo", async ({ page }) => {
  await login(page, "otro@otra.test");
  await page.goto("/panel/catalogo");
  await page.getByRole("tab", { name: "Servicios" }).click();
  await page.getByRole("button", { name: "Corte" }).click();
  await expect(page.getByText("Comisión (%)")).toHaveCount(0);

  await page.goto("/panel/configuracion");
  await page.getByRole("switch", { name: "Usar comisiones (porcentaje)" }).click();
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expectToast(page, "Ajustes guardados");

  await page.goto("/panel/catalogo");
  await page.getByRole("tab", { name: "Servicios" }).click();
  await page.getByRole("button", { name: "Corte" }).click();
  await expect(page.getByText("Comisión (%)")).toBeVisible();
  await expect(page.getByRole("link", { name: "Comisiones" }).first()).toBeVisible();
});
