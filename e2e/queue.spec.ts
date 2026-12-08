import { expect, test, type Page } from "@playwright/test";
import { expectToast, login } from "./helpers";

// La fila de Casa Central es compartida: estos tests corren en serie y en un solo viewport.
// Requiere base recién reseteada (`supabase db reset`), sin turnos de corridas anteriores.
test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "tablet", "La fila se prueba en serie en el viewport de mostrador");
});

const unique = (base: string) => `${base} ${Date.now().toString(36).slice(-4)}`;

async function giveNumber(page: Page, name: string, barber?: string) {
  await page.getByRole("button", { name: "Dar número" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nombre del cliente").fill(name);
  if (barber) await dialog.getByRole("button", { name: barber, exact: true }).click();
  await dialog.getByRole("button", { name: "Corte clásico", exact: true }).click();
  await dialog.getByRole("button", { name: "Dar número" }).click();
  const number = dialog.getByLabel(/^Número \d+$/);
  await expect(number).toBeVisible();
  const ticket = Number((await number.getAttribute("aria-label"))!.replace("Número ", ""));
  await dialog.getByRole("button", { name: "Listo" }).click();
  return ticket;
}

test("recepción da número, el barbero lo llama, lo atiende y lo manda a cobro", async ({ page, browser }) => {
  const name = unique("Carlos");
  await login(page, "cajero@gus.test");
  await expect(page).toHaveURL(/\/mostrador$/);
  const ticket = await giveNumber(page, name, "Andrés");
  const row = page.getByRole("list", { name: "Turnos en espera" }).getByRole("listitem").filter({ hasText: name });
  await expect(row).toContainText(`#${ticket}`);
  await expect(row).toContainText("Pidió a Andrés");

  const barber = await (await browser.newContext()).newPage();
  await login(barber, "andres@gus.test");
  await expect(barber).toHaveURL(/\/mi-fila$/);
  await expect(barber.getByText(name)).toBeVisible();
  // Atender = llamar y empezar en un toque
  await barber.getByRole("button", { name: `Atender #${ticket} · ${name}` }).click();
  const current = barber.getByRole("article", { name: "Turno actual" });
  await expect(current).toContainText(name);
  await expect(current.getByRole("button", { name: /Corte clásico/ })).toHaveAttribute("aria-pressed", "true");
  await expect(current.getByRole("button", { name: /Cobrar Gs\. 50\.000/ })).toBeVisible();
  await current.getByRole("button", { name: "Enviar a caja" }).click();
  await expectToast(barber, `#${ticket} enviado a caja`);
  await barber.context().close();

  // El mostrador se actualiza solo (cada 5 s).
  await expect(page.getByRole("region", { name: "Listos para cobrar" })).toContainText(name, { timeout: 15_000 });
  await expect(row).toHaveCount(0);
});

test("se retiró, con deshacer", async ({ page }) => {
  const name = unique("Rodrigo");
  await login(page, "cajero@gus.test");
  const ticket = await giveNumber(page, name, "Gustavo");
  const row = page.getByRole("list", { name: "Turnos en espera" }).getByRole("listitem").filter({ hasText: name });

  await row.getByRole("button", { name: `Se retiró #${ticket}` }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(row).toBeVisible();

  await row.getByRole("button", { name: `Se retiró #${ticket}` }).click();
  await expect(row).toHaveCount(0);
});

test("el mostrador llama por un barbero sin celular y marca que no vino", async ({ page }) => {
  const name = unique("Hugo");
  await login(page, "cajero@gus.test");
  const ticket = await giveNumber(page, name, "Ragnar");
  const ragnar = page.getByRole("article", { name: "Ragnar" });
  // Ragnar arranca en descanso en el seed.
  await ragnar.getByRole("button", { name: "Marcar disponible" }).click();
  await ragnar.getByRole("button", { name: "Llamar siguiente para Ragnar" }).click();
  await expect(ragnar).toContainText(`#${ticket} · ${name}`);
  await ragnar.getByRole("button", { name: "No vino" }).click();
  await expect(ragnar).not.toContainText(name);
  await expect(ragnar.getByRole("button", { name: "Llamar siguiente para Ragnar" })).toBeVisible();
});

test("corregir un turno y verlo en el historial del día", async ({ page }) => {
  const typo = unique("Jaun");
  const fixed = typo.replace("Jaun", "Juan");
  await login(page, "cajero@gus.test");
  const ticket = await giveNumber(page, typo, "Gustavo");

  await page.getByRole("button", { name: `Editar turno #${ticket}` }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nombre del cliente").fill(fixed);
  await dialog.getByLabel("Barbero").selectOption({ label: "Andrés" });
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expectToast(page, `Turno #${ticket} corregido`);
  const row = page.getByRole("list", { name: "Turnos en espera" }).getByRole("listitem").filter({ hasText: fixed });
  await expect(row).toContainText("Pidió a Andrés");
  await expect(row).toContainText(`#${ticket}`);

  await row.getByRole("button", { name: `Se retiró #${ticket}` }).click();
  await expect(row).toHaveCount(0);

  await page.getByRole("link", { name: "Días anteriores" }).click();
  const day = page.getByRole("list", { name: "Turnos del día" });
  await expect(day.getByRole("listitem").filter({ hasText: fixed })).toContainText("Se retiró");
  await page.getByRole("button", { name: "Día anterior" }).click();
  await expect(page.getByText("No hubo turnos ese día")).toBeVisible();
});
