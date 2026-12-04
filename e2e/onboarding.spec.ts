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

test("un negocio nuevo se registra en 4 pasos, arma su equipo y queda en prueba de 10 días", async ({ page }) => {
  await page.goto("/empezar");
  await expect(page.getByText("Paso 1 de 4 · Tu cuenta")).toBeVisible();
  await page.getByLabel("Tu nombre").fill("Dueño E2E");
  await page.getByLabel("Correo electrónico").fill(ownerEmail);
  await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Crear cuenta" }).click();

  await expect(page).toHaveURL(/\/empezar\/negocio$/);
  await page.getByLabel("Nombre de tu barbería").fill(bizName);
  await expect(page.getByText(`/b/barberia-e2e-${id}`)).toBeVisible();
  await expect(page.getByText("Disponible")).toBeVisible();
  await page.getByLabel("Tu WhatsApp (opcional)").fill("0981 123 456");
  await page.getByRole("button", { name: "Crear mi barbería" }).click();

  await expect(page).toHaveURL(/\/empezar\/equipo$/);
  await expect(page.getByLabel("Tu nombre como barbero")).toHaveValue("Dueño E2E");
  await page.getByLabel("Yo también corto").uncheck();
  await expect(page.getByRole("button", { name: "Guardar y seguir" })).toBeDisabled();
  await page.getByRole("button", { name: "Agregar barbero" }).click();
  await page.getByLabel("Nombre del barbero 1").fill("Lito");
  await page.getByRole("button", { name: "Guardar y seguir" }).click();

  await expect(page).toHaveURL(/\/empezar\/listo$/);
  await expect(page.getByRole("heading", { name: "¡Tu barbería está lista!" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Cómo es un día con Glød" }).getByRole("listitem")).toHaveCount(3);
  await page.getByRole("link", { name: "Abrir mi fila" }).click();
  await expect(page).toHaveURL(/\/mostrador$/);
  await expect(page.getByText(`${bizName} · Casa Central · Dueño`).filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/Prueba gratis: te quedan 10 días \(hasta el/)).toBeVisible();
  await expect(page.getByRole("article", { name: "Lito" })).toBeVisible();

  // Primeros pasos: muestra el siguiente y se puede ocultar
  const steps = page.getByRole("region", { name: "Primeros pasos" });
  await expect(steps).toContainText("Primeros pasos · 1 de 5");
  await expect(steps).toContainText("Dá tu primer número");
  await steps.getByRole("button", { name: "Ver todos" }).click();
  await expect(steps.getByRole("listitem").filter({ hasText: "Cargá tus barberos" })).toContainText("hecho");
  await steps.getByRole("button", { name: "Ocultar primeros pasos" }).click();
  await expect(steps).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("article", { name: "Lito" })).toBeVisible();
  await expect(steps).toHaveCount(0);

  // Volver atrás no crea un segundo negocio
  await page.goto("/empezar/negocio");
  await expect(page.getByText(`Ya creaste ${bizName}`)).toBeVisible();
  await page.getByRole("button", { name: `Ir a ${bizName}` }).click();
  await expect(page).toHaveURL(/\/mostrador$/);

  await page.goto("/panel/plan");
  await page.getByRole("button", { name: "Quiero el plan Pro Completo" }).click();
  await expectToast(page, "Te esperamos con el comprobante");
});

test("quien deja el registro a medias lo retoma al ingresar", async ({ page, browser }) => {
  const email = `amedias.${id}@test.local`;
  await page.goto("/empezar");
  await page.getByLabel("Tu nombre").fill("A Medias");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page).toHaveURL(/\/empezar\/negocio$/);

  const again = await (await browser.newContext()).newPage();
  await login(again, email);
  await expect(again).toHaveURL(/\/empezar\/negocio$/);
  await again.getByLabel("Nombre de tu barbería").fill(`A Medias ${id}`);
  await again.getByRole("button", { name: "Crear mi barbería" }).click();
  await expect(again).toHaveURL(/\/empezar\/equipo$/);
  await again.context().close();

  const third = await (await browser.newContext()).newPage();
  await login(third, email);
  await expect(third).toHaveURL(/\/empezar\/equipo$/);
  await third.context().close();
});

test("el backoffice ve el pedido y activa el plan", async ({ page, browser }) => {
  await login(page, "admin@glod.test");
  await expect(page).toHaveURL(/\/backoffice$/);
  const row = page.getByRole("listitem", { name: bizName });
  await expect(row).toContainText("Pidió el plan Pro Completo");
  await expect(row).toContainText("Recién empieza");
  await expect(row.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", /wa\.me\/595981123456\?text=.*comprobante/);
  await row.getByRole("button", { name: "Registrar pago" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Registrar Gs. 199.000" }).click();
  await expectToast(page, "Pago registrado y plan activado");
  await expect(row).toHaveCount(0); // ya no hay nada pendiente
  await page.getByRole("navigation", { name: "Backoffice" }).getByRole("link", { name: "Negocios" }).click();
  await expect(row).toContainText("Activo · Pro Completo");
  await page.getByRole("link", { name: `Ver ficha de ${bizName}` }).click();
  await expect(page.getByRole("heading", { name: bizName })).toBeVisible();
  await expect(page.getByRole("list", { name: "Primeros pasos" })).toContainText("Cargó sus barberos: hecho");
  await expect(page.getByRole("list", { name: "Primeros pasos" })).toContainText("Dio su primer turno: pendiente");
  await expect(page.getByRole("list", { name: "Pagos" })).toContainText("Gs. 199.000");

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
  for (const path of ["/backoffice", "/backoffice/negocios", "/backoffice/negocios/00000000-0000-0000-0000-000000000000"]) {
    await page.goto(path);
    await expect(page.getByText("Solo para el equipo de Glød")).toBeVisible();
  }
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
  await expect(page.getByRole("table", { name: "Equipo" })).toContainText(invitee);
  await expect(page.getByRole("region", { name: "Invitaciones pendientes" })).toHaveCount(0);

  // Editar su ficha: darle también Casa Central
  await page.getByRole("button", { name: `Ver ficha de ${invitee}` }).click();
  await expect(page.getByRole("checkbox", { name: "Lambaré" })).toBeChecked();
  await page.getByRole("checkbox", { name: "Casa Central" }).check();
  await page.getByRole("dialog").getByRole("button", { name: "Guardar cambios" }).click();
  await expectToast(page, "Cambios guardados");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("table", { name: "Equipo" }).getByRole("row").filter({ hasText: invitee })).toContainText("Todas las sucursales");
});

test("con plan Pro, activar comisiones muestra el porcentaje en el catálogo", async ({ page }) => {
  await login(page, ownerEmail);
  await page.goto("/panel/configuracion");
  await page.getByRole("switch", { name: "Usar comisiones (porcentaje)" }).click();
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expectToast(page, "Ajustes guardados");

  await page.goto("/panel/servicios");
  await expect(page.getByRole("columnheader", { name: /Comisión/ })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Panel" }).getByRole("link", { name: "Comisiones" })).toBeVisible();
  await page.getByRole("button", { name: "Editar Corte", exact: true }).click();
  await expect(page.getByRole("dialog").getByText("Comisión (%)")).toBeVisible();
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
  await page.goto("/panel/productos");
  await expect(page.getByText("Control de stock y alertas")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: /Stock/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Nuevo producto" }).first().click(); // también está en el estado vacío
  await expect(page.getByRole("dialog").getByText("Comisión (%)")).toHaveCount(0);
  await expect(page.getByRole("dialog").getByText("Controlar stock")).toHaveCount(0);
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

test("ficha del backoffice: plan, días, suspender, pagos, seguimiento y soporte", async ({ page, browser }) => {
  test.slow();
  await login(page, "admin@glod.test");
  await page.getByRole("navigation", { name: "Backoffice" }).getByRole("link", { name: "Negocios" }).click();
  await page.getByLabel("Buscar negocio").fill(bizName);
  await page.getByLabel("Uso", { exact: true }).selectOption("new");
  await expect(page.getByRole("status").filter({ hasText: /^1 de \d+/ })).toBeVisible();
  await page.getByLabel("Estado de la cuenta").selectOption("suspended");
  await expect(page.getByText("Ningún negocio coincide con los filtros.")).toBeVisible();
  await page.getByRole("button", { name: "Limpiar" }).click();
  await page.getByRole("link", { name: `Ver ficha de ${bizName}` }).click();
  const account = page.getByRole("region", { name: "Plan y cuenta" });
  const history = page.getByRole("list", { name: "Historial", exact: true });
  const dialog = page.getByRole("dialog");
  await expect(account).toContainText("Pro Completo");

  // Cambiar de plan: muestra la fecha antes de confirmar y aplica esa misma
  await account.getByRole("button", { name: "Cambiar plan" }).click();
  await dialog.getByLabel("Plan nuevo").selectOption({ index: 0 });
  await dialog.getByLabel("Motivo").fill("Probó y prefiere otro");
  await expect(dialog.getByRole("status")).toContainText(/Le quedan \d+ días: equivalen a \d+ en el plan nuevo/);
  const promised = (await dialog.getByRole("status").getByRole("strong").textContent())!;
  await dialog.getByRole("button", { name: "Cambiar plan" }).click();
  await expectToast(page, "Plan cambiado");
  await expect(account).toContainText(promised);
  await expect(history).toContainText("Motivo: Probó y prefiere otro");

  // Dar días
  await account.getByRole("button", { name: "Dar o quitar días" }).click();
  await dialog.getByLabel("Cantidad").fill("3");
  await dialog.getByLabel("Motivo").fill("Cortesía");
  await dialog.getByRole("button", { name: "Dar 3 días" }).click();
  await expectToast(page, "Vencimiento actualizado");
  await expect(history).toContainText("+3 días");

  // Suspender corta el acceso; reactivar lo devuelve
  await account.getByRole("button", { name: "Suspender" }).click();
  await dialog.getByLabel("Motivo").fill("Pidió una pausa");
  await dialog.getByRole("button", { name: "Suspender negocio" }).click();
  await expectToast(page, "Negocio suspendido");
  await expect(account).toContainText("Pidió una pausa");
  await account.getByRole("button", { name: "Reactivar" }).click();
  await expectToast(page, "Negocio reactivado");
  await expect(account.getByRole("button", { name: "Suspender" })).toBeVisible();

  // Anular el pago: avisa que el vencimiento no se mueve, porque hubo cambios después
  await page.getByRole("button", { name: "Anular pago de Gs. 199.000" }).click();
  await expect(dialog).toContainText("El plan y el vencimiento no cambian");
  await dialog.getByLabel("Motivo").fill("Cargado por error");
  await dialog.getByRole("button", { name: "Anular pago" }).click();
  await expectToast(page, "Pago anulado");
  await expect(page.getByRole("list", { name: "Pagos" })).toContainText("Anulado: Cargado por error");
  await expect(page.getByRole("region", { name: "Pagos" })).toContainText("Total cobrado: Gs. 0");

  // Notas, límite y función a mano
  await page.getByLabel("Nota nueva").fill("Prefiere que lo llamen de tarde");
  await page.getByRole("button", { name: "Guardar nota" }).click();
  await expect(page.getByRole("list", { name: "Notas" })).toContainText("Prefiere que lo llamen de tarde");
  await page.getByLabel("Ampliar barberos a").fill("25");
  await page.getByRole("button", { name: "Ampliar barberos", exact: true }).click();
  await expect(page.getByRole("region", { name: "Límites" })).toContainText("de 25");
  const multi = page.getByRole("switch", { name: "Consolidado de todas las sucursales" });
  await multi.click();
  await expectToast(page, "Función habilitada");
  await expect(multi).toBeChecked();

  // Enlace de clave: el correo llega y lleva a crear una clave nueva
  await page.getByRole("button", { name: `Mandar enlace de clave a ${ownerEmail}` }).click();
  await expectToast(page, `Le mandamos el correo a ${ownerEmail}`);
  const owner = await (await browser.newContext()).newPage();
  await owner.goto(await lastEmailLink(ownerEmail));
  await expect(owner).toHaveURL(/\/nueva-clave/);
  await owner.context().close();

  // Próximo contacto para hoy: aparece en el inicio hasta marcarlo
  const contact = page.getByRole("region", { name: "Próximo contacto" });
  await expect(contact).toContainText("Último contacto: nunca");
  const today = await contact.getByLabel("Fecha").getAttribute("min");
  await contact.getByLabel("Fecha").fill(today!);
  await contact.getByLabel("Para qué").fill("Ver si usó la caja");
  await contact.getByRole("button", { name: "Agendar" }).click();
  await expectToast(page, "Contacto agendado");
  await page.getByRole("navigation", { name: "Backoffice" }).getByRole("link", { name: "Inicio" }).click();
  const row = page.getByRole("region", { name: "Para hacer hoy" }).getByRole("listitem", { name: bizName });
  await expect(row).toContainText("Contacto agendado: Ver si usó la caja");
  await row.getByRole("button", { name: "Ya lo contacté" }).click();
  await expectToast(page, "Contacto registrado");
  await expect(row).toHaveCount(0);
});

test("el inicio del backoffice muestra a quien se registró y no creó su negocio", async ({ page, browser }) => {
  const email = `sinnegocio.${id}@test.local`;
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/empezar");
  await visitor.getByLabel("Tu nombre").fill("Persona Sin Negocio");
  await visitor.getByLabel("Correo electrónico").fill(email);
  await visitor.getByLabel("Contraseña (mínimo 8)").fill(PASSWORD);
  await visitor.getByRole("button", { name: "Crear cuenta gratis" }).click();
  await expect(visitor).toHaveURL(/\/empezar\/negocio$/);
  await visitor.context().close();

  await login(page, "admin@glod.test");
  const leads = page.getByRole("list", { name: "Registrados sin negocio" });
  await expect(leads).toContainText(email);
  await expect(leads).not.toContainText(ownerEmail);
  await expect(page.getByRole("region", { name: "Dónde se traban las pruebas" })).toContainText(/Cargó sus barberos\s*\d+ de \d+/);
  await expect(page.getByText("Ingreso mensual (MRR)")).toBeVisible();
});
