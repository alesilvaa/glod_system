import { expect, test } from "@playwright/test";
import { expectToast, loginAt } from "./helpers";

// Circuito del día en Lambaré (no comparte fila ni caja con otros tests). Requiere `supabase db reset`.
test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "tablet", "El circuito de caja se prueba en serie en el viewport de mostrador");
});

test("abrir caja → atender → cobrar dividido → venta suelta → egreso → anular → cerrar", async ({ page }) => {
  const name = `Pedro ${Date.now().toString(36).slice(-4)}`;
  await loginAt(page, "encargado@gus.test", "Lambaré");

  // Sin caja abierta, cobro manda a abrirla
  await page.goto("/mostrador/cobro");
  await expect(page.getByText("La caja está cerrada")).toBeVisible();
  await page.getByRole("link", { name: "Abrir caja" }).click();
  await page.getByRole("button", { name: "Abrir caja" }).click();
  await expect(page.getByText("Efectivo esperado en caja")).toBeVisible();
  await expect(page.getByRole("link", { name: "Caja abierta" })).toBeVisible();

  // Turno atendido por Lucas (sin celular: se opera desde el mostrador)
  await page.getByRole("navigation", { name: "Mostrador" }).getByRole("link", { name: "Fila" }).click();
  await page.getByRole("button", { name: "Nuevo cliente" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nombre del cliente").fill(name);
  await dialog.getByRole("button", { name: "Lucas", exact: true }).click();
  await dialog.getByRole("button", { name: "Corte clásico", exact: true }).click();
  await dialog.getByRole("button", { name: "Dar número" }).click();
  await dialog.getByRole("button", { name: "Listo" }).click();
  const lucas = page.getByRole("article", { name: "Lucas" });
  await lucas.getByRole("button", { name: "Llamar siguiente para Lucas" }).click();
  await lucas.getByRole("button", { name: "Empezó" }).click();
  await lucas.getByRole("button", { name: "Terminar y enviar a cobro" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Enviar a cobro" }).click();

  // Cobro: corte + pomada, dividido efectivo/transferencia
  await page.getByRole("link", { name: new RegExp(`Cobrar #\\d+ ${name}`) }).click();
  const account = page.getByRole("region", { name: "Detalle de cuenta" });
  await expect(account).toContainText("Gs. 50.000");
  await page.getByRole("button", { name: "Sumar Pomada mate" }).click();
  await expect(account.getByRole("button", { name: "Confirmar cobro · Gs. 95.000" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sumar Aceite para barba" })).toBeDisabled(); // sin stock en Lambaré
  await account.getByRole("button", { name: "Dividir pago" }).click();
  await account.getByLabel("Monto del primer pago").fill("50000");
  await account.getByRole("radiogroup", { name: "Pago 2" }).getByRole("radio", { name: "Transferencia" }).click();
  await account.getByRole("button", { name: "Confirmar cobro · Gs. 95.000" }).click();
  await expectToast(page, new RegExp(`Cobrado #\\d+ ${name} · Gs\\. 95\\.000`));

  // Venta suelta con vuelto
  await page.getByRole("button", { name: "Venta suelta" }).click();
  await page.getByRole("button", { name: "Sumar Pomada mate" }).click();
  await account.getByLabel("Recibido (opcional)").fill("50000");
  await expect(account.getByText("Vuelto:")).toContainText("Gs. 5.000");
  await account.getByRole("button", { name: "Confirmar cobro · Gs. 45.000" }).click();
  await expectToast(page, "Cobrado Venta suelta · Gs. 45.000");
  await page.getByRole("button", { name: "Venta suelta" }).click();
  await expect(page.getByRole("button", { name: "Sumar Pomada mate" })).toContainText("2 en stock");

  // Caja: egreso, anulación y cierre sin diferencia
  await page.getByRole("navigation", { name: "Mostrador" }).getByRole("link", { name: "Caja", exact: true }).click();
  await page.getByRole("button", { name: "Registrar egreso o vale" }).click();
  await page.getByLabel("Monto", { exact: true }).fill("15000");
  await page.getByLabel("Motivo").fill("Insumos");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Gs. 280.000")).toBeVisible(); // 200.000 + 50.000 + 45.000 − 15.000

  await page.getByRole("button", { name: "Anular venta de Gs. 45.000" }).click();
  await page.getByLabel("Motivo").fill("Prueba e2e");
  await page.getByRole("dialog").getByRole("button", { name: "Anular venta" }).click();
  await expectToast(page, "Venta anulada");
  await expect(page.getByText("Gs. 235.000")).toBeVisible();

  await page.getByLabel("Efectivo contado real").fill("235000");
  await expect(page.getByRole("status").filter({ hasText: "Diferencia de caja" })).toContainText("Gs. 0");
  await page.getByRole("button", { name: "Cerrar caja" }).click();
  await expectToast(page, "Caja cerrada");
  await expect(page.getByRole("heading", { name: "Abrir caja" })).toBeVisible();
});
