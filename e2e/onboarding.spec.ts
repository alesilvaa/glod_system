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
  await page.getByLabel("Tu WhatsApp").fill("0981 123 456");
  await page.getByRole("button", { name: "Crear mi negocio" }).click();

  await expect(page).toHaveURL(/\/empezar\/equipo$/);
  await page.getByLabel("Barbero 1").fill("Lito");
  await page.getByRole("button", { name: "Guardar y abrir el mostrador" }).click();
  await expect(page).toHaveURL(/\/mostrador$/);
  await expect(page.getByText(`${bizName} · Casa Central · Dueño`).filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/Prueba gratis: te quedan 10 días \(hasta el/)).toBeVisible();
  await expect(page.getByRole("article", { name: "Lito" })).toBeVisible();

  await page.goto("/panel/plan");
  await page.getByRole("button", { name: "Quiero el plan Pro Completo" }).click();
  await expectToast(page, "Te esperamos con el comprobante");
});

test("el backoffice ve el pedido y activa el plan", async ({ page, browser }) => {
  await login(page, "admin@glod.test");
  await expect(page).toHaveURL(/\/backoffice$/);
  const row = page.getByRole("listitem", { name: bizName });
  await expect(row).toContainText("Pidió el plan Pro Completo");
  await expect(row).toContainText("+595981123456");
  await row.getByRole("button", { name: "Registrar pago" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Registrar Gs. 199.000" }).click();
  await expectToast(page, "Pago registrado y plan activado");
  await page.getByRole("tab", { name: /Todos/ }).click();
  await expect(row).toContainText("Activo · Pro Completo");
  await row.getByRole("button", { name: "Ver pagos" }).click();
  await expect(row).toContainText("Gs. 199.000");

  const owner = await (await browser.newContext()).newPage();
  await login(owner, ownerEmail);
  await owner.goto("/panel/plan");
  await expect(owner.getByRole("region", { name: "Estado de la cuenta" })).toContainText("Pro Completo pagado hasta el");
  await expect(owner.getByRole("region", { name: "Mis pagos" }).or(owner.getByText("Cubre hasta el")).first()).toBeVisible();
  await expect(owner.getByText(/Prueba gratis/)).toHaveCount(0);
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
  await page.getByRole("button", { name: "Invitar persona" }).click();
  await page.getByLabel("Correo", { exact: true }).fill(invitee);
  await page.getByLabel("Rol", { exact: true }).selectOption("reception");
  await page.getByRole("checkbox", { name: "Casa Central" }).uncheck();
  await page.getByRole("checkbox", { name: "Lambaré" }).check();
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
  await expect(page.getByRole("region", { name: "Equipo" })).toContainText(invitee);
  await expect(page.getByRole("region", { name: "Invitaciones pendientes" })).toHaveCount(0);

  // Editar su ficha: darle también Casa Central
  await page.getByRole("button", { name: `Ver ficha de ${invitee}` }).click();
  await expect(page.getByRole("checkbox", { name: "Lambaré" })).toBeChecked();
  await page.getByRole("checkbox", { name: "Casa Central" }).check();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expectToast(page, "Cambios guardados");
  await expect(page.getByRole("button", { name: `Ver ficha de ${invitee}` })).toContainText("Todas las sucursales");
});

test("con plan Pro, activar comisiones muestra el porcentaje en el catálogo", async ({ page }) => {
  await login(page, ownerEmail);
  await page.goto("/panel/configuracion");
  await page.getByRole("switch", { name: "Usar comisiones (porcentaje)" }).click();
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expectToast(page, "Ajustes guardados");

  await page.goto("/panel/catalogo");
  await page.getByRole("tab", { name: "Servicios" }).click();
  await page.getByRole("button", { name: "Corte", exact: true }).click();
  await expect(page.getByText("Comisión (%)")).toBeVisible();
  await expect(page.getByRole("link", { name: "Comisiones" }).first()).toBeVisible();
});

test("el plan Inicial ve candados en lo que es del Pro", async ({ page }) => {
  await login(page, "otro@otra.test");
  await expect(page).toHaveURL(/\/panel$/);
  await expect(page.getByRole("link", { name: /Semana.*Pro/ })).toHaveAttribute("href", "/panel/plan");
  await expect(page.getByRole("link", { name: /Exportar.*Pro/ })).toBeVisible();
  const res = await page.request.get("/panel/exportar?periodo=dia");
  expect(res.status()).toBe(403);
  await page.goto("/panel?periodo=semana");
  await expect(page.getByText("Ingresos hoy")).toBeVisible(); // vuelve al día

  await page.goto("/panel/metas");
  await expect(page.getByText("Disponible en el plan Pro")).toBeVisible();
  await page.goto("/panel/configuracion");
  await expect(page.getByRole("switch", { name: "Usar comisiones (porcentaje)" })).toBeDisabled();
  await page.goto("/panel/catalogo");
  await page.getByRole("tab", { name: "Productos" }).click();
  await page.getByRole("button", { name: "Agregar producto" }).click();
  await expect(page.getByText("Comisión (%)")).toHaveCount(0);
});

test("Mi cuenta: cambiar nombre y contraseña", async ({ page }) => {
  await login(page, ownerEmail);
  await page.goto("/cuenta");
  await page.getByLabel("Nombre").fill("Dueño Renombrado");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expectToast(page, "Nombre actualizado");

  const newPass = `${PASSWORD}-nueva`;
  await page.getByLabel("Contraseña actual").fill("incorrecta");
  await page.getByLabel("Nueva (mínimo 8)").fill(newPass);
  await page.getByLabel("Repetí la nueva").fill(newPass);
  await page.getByRole("button", { name: "Cambiar contraseña" }).click();
  await expectToast(page, "La contraseña actual no es correcta.");

  await page.getByLabel("Contraseña actual").fill(PASSWORD);
  await page.getByRole("button", { name: "Cambiar contraseña" }).click();
  await expectToast(page, "Contraseña cambiada");

  await page.getByRole("button", { name: "Salir" }).click();
  await page.waitForURL(/\/ingresar/);
  await page.getByLabel("Correo electrónico").fill(ownerEmail);
  await page.getByLabel("Contraseña", { exact: true }).fill(newPass);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/ingresar"));
  await page.goto("/cuenta");
  await expect(page.getByLabel("Nombre")).toHaveValue("Dueño Renombrado");
});
