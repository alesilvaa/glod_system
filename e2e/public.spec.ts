import { expect, test } from "@playwright/test";
import { login } from "./helpers";

// Flujo del cliente sin login en "Otra Barbería" (ningún otro test usa su fila). Requiere `supabase db reset`.
test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "celular", "El cliente se prueba en el viewport de celular");
});

const SLUG = "otra-barberia";
const TV = "/tv/demo-tv-otra-centro";

test("el cliente saca número por QR, lo ve la TV, lo llaman y su celular avisa", async ({ page, browser }) => {
  await page.goto(`/b/${SLUG}`);
  await expect(page.getByRole("heading", { name: "Otra Barbería" })).toBeVisible();
  await page.getByLabel("Tu nombre").fill("Ana Gómez");
  await page.getByRole("button", { name: "Sacar mi número" }).click();
  await expect(page).toHaveURL(/\/fila\/[0-9a-f]+$/);
  const turn = page.getByRole("region", { name: "Tu turno" });
  await expect(turn).toContainText("Tu número");
  const ticket = (await turn.locator("p.num").first().innerText()).trim(); // "#1"

  const tv = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  await tv.goto(TV);
  await expect(tv.getByRole("region", { name: "Próximos en fila" })).toContainText("Ana G.");
  await expect(tv.getByRole("region", { name: "Próximos en fila" })).not.toContainText("Gómez"); // solo inicial
  await expect(tv.getByRole("region", { name: "Sacá tu número con el celular" })).toBeVisible();

  const counter = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await login(counter, "otro@otra.test");
  await counter.goto("/mostrador");
  await expect(counter.getByRole("list", { name: "Turnos en espera" })).toContainText("Ana Gómez");
  await counter.getByRole("button", { name: "Llamar siguiente para Pedro" }).click();

  // Se actualizan solos (cada 5 s)
  await expect(turn).toContainText("¡Te toca!", { timeout: 15_000 });
  await expect(turn).toContainText("Pedro");
  await expect(tv.getByRole("region", { name: "Ahora llamando" })).toContainText("Ana G.", { timeout: 15_000 });
  await expect(tv.getByRole("region", { name: "Ahora llamando" })).toContainText(ticket);
  await tv.context().close();
  await counter.context().close();
});

test("el cliente ve su turno al volver y puede cancelarlo", async ({ page }) => {
  await page.goto(`/b/${SLUG}`);
  await page.getByLabel("Tu nombre").fill("Beto Díaz");
  await page.getByRole("button", { name: "Sacar mi número" }).click();
  await expect(page).toHaveURL(/\/fila\//);
  const trackerUrl = page.url();

  await page.goto(`/b/${SLUG}`);
  await page.getByRole("link", { name: /Mi turno #\d+/ }).click();
  await expect(page).toHaveURL(trackerUrl);

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "No voy a poder ir (cancelar turno)" }).click();
  await expect(page.getByRole("region", { name: "Tu turno" })).toContainText("Cancelaste este turno.");
  await expect(page.getByRole("link", { name: "Sacar otro número" })).toBeVisible();

  // La próxima vez, en el mismo celular: ya lo conoce, un solo botón.
  await page.goto(`/b/${SLUG}`);
  await expect(page.getByText("Hola, Beto Díaz")).toBeVisible();
  await expect(page.getByLabel("Tu nombre")).toHaveCount(0);
  await page.getByRole("button", { name: "¿No sos Beto Díaz?" }).click();
  await expect(page.getByLabel("Tu nombre")).toBeVisible();
});

test("un mismo celular no saca dos números a la vez", async ({ page, browser }) => {
  await page.goto(`/b/${SLUG}`);
  await page.getByLabel("Tu nombre").fill("Caro");
  await page.getByLabel("Celular (opcional)").fill("0981 555 666");
  await page.getByRole("button", { name: "Sacar mi número" }).click();
  await expect(page).toHaveURL(/\/fila\//);

  const other = await (await browser.newContext()).newPage();
  await other.goto(`/b/${SLUG}`);
  await other.getByLabel("Tu nombre").fill("Caro de nuevo");
  await other.getByLabel("Celular (opcional)").fill("0981555666");
  await other.getByRole("button", { name: "Sacar mi número" }).click();
  await expect(other.getByText("Ya tenés un número activo con ese celular")).toBeVisible();
  await other.context().close();
});

test("un enlace de TV o de turno inválido no muestra nada", async ({ page }) => {
  await page.goto("/tv/no-existe");
  await expect(page.getByText("Esta pantalla no está configurada")).toBeVisible();
  await page.goto("/fila/no-existe");
  await expect(page.getByText("No encontramos tu turno")).toBeVisible();
  await page.goto("/b/no-existe");
  await expect(page.getByText("No encontramos ese local")).toBeVisible();
});
