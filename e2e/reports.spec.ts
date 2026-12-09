import { expect, test } from "@playwright/test";
import { expectToast, login, loginAt } from "./helpers";

// Usa la caja y las ventas de Casa Central (ningún otro test cobra ahí). Requiere `supabase db reset`.
test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "escritorio", "Reportes se prueban en serie en el viewport de escritorio");
});

test("el panel refleja un cobro, la meta y exporta CSV", async ({ page }) => {
  await loginAt(page, "dueno@gus.test", "Casa Central");
  await page.goto("/panel");
  const revenue = page.getByRole("region", { name: "Indicadores" });
  await expect(revenue).toContainText("Ingresos hoy");

  // Venta de producto de 40.000 en Casa Central
  await page.goto("/mostrador/caja");
  await page.getByRole("button", { name: "Abrir caja" }).click();
  await expect(page.getByText("Efectivo esperado en caja")).toBeVisible();
  await page.goto("/mostrador/cobro");
  await page.getByRole("button", { name: "Vender producto" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sumar una Cera fijadora" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cobrar Gs. 40.000 · Efectivo" }).click();
  await expectToast(page, "Cobrado Venta · Gs. 40.000");

  // Meta de la sucursal
  await page.goto("/panel/metas");
  await page.getByRole("button", { name: "Editar metas de Sucursal Casa Central" }).filter({ visible: true }).click();
  await page.getByRole("dialog").getByLabel("Meta diaria de Sucursal Casa Central").fill("80000");
  await page.getByRole("dialog").getByRole("button", { name: "Guardar metas" }).click();
  await expectToast(page, "Metas guardadas");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.goto("/panel");
  await expect(revenue).toContainText("Gs. 40.000");
  await expect(revenue).toContainText("Meta: 50%");
  await expect(page.getByRole("region", { name: "Servicios y productos" })).toContainText("Productos (1)");

  // Semana incluye lo de hoy
  await page.getByRole("link", { name: "Semana" }).click();
  await expect(page).toHaveURL(/periodo=semana/);
  await expect(revenue).toContainText("Ingresos de la semana");

  // CSV
  const res = await page.request.get("/panel/exportar?periodo=dia&alcance=sucursal");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/csv");
  const csv = await res.text();
  expect(csv).toContain("Fecha;Hora;Sucursal");
  expect(csv).toMatch(/Cobrada;Cera fijadora;.*;40000/);
});

test("el barbero ve su día pero no los reportes", async ({ page }) => {
  await login(page, "gustavo@gus.test");
  await expect(page).toHaveURL(/\/mi-fila$/);
  await expect(page.getByText(/^Hoy: Gs\./)).toBeVisible();
  await page.getByRole("link", { name: "Mi día" }).click();
  await expect(page.getByRole("heading", { name: "Mi día" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Resumen de hoy" })).toContainText("Generaste hoy");
  await page.goto("/panel");
  await expect(page.getByText("No tenés permiso para ver esto")).toBeVisible();
  const res = await page.request.get("/panel/exportar?periodo=dia");
  expect(res.status()).toBe(403);
});
