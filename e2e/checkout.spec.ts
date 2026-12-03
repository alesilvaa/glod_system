import { expect, test } from "@playwright/test";
import { expectToast, loginAt } from "./helpers";

// Circuito del día en Lambaré (no comparte fila ni caja con otros tests). Requiere `supabase db reset`.
test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "tablet", "El circuito de caja se prueba en serie en el viewport de mostrador");
});

test("abrir caja → atender → cobrar dividido → venta suelta → egreso → anular → cerrar → historial", async ({ page }) => {
  test.slow(); // recorre el día completo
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

  // Egreso mal cargado: se anula, deja de restar y queda tachado con su motivo
  await page.getByRole("button", { name: "Anular egreso de Gs. 15.000" }).click();
  await page.getByRole("dialog").getByLabel("Motivo").fill("Monto equivocado");
  await page.getByRole("dialog").getByRole("button", { name: "Anular egreso" }).click();
  await expectToast(page, "Movimiento anulado");
  await expect(page.getByRole("list", { name: "Movimientos de caja" })).toContainText(/Anulado por .+: Monto equivocado/);
  await expect(page.getByText("Gs. 250.000").first()).toBeVisible();

  // Con diferencia se puede dejar una nota; sin diferencia no se pide
  await page.getByLabel("Efectivo contado real").fill("250000");
  await expect(page.getByRole("status").filter({ hasText: "Diferencia de caja" })).toContainText("Gs. 0");
  await expect(page.getByLabel("¿Qué pasó? (opcional)")).toBeHidden();
  await page.getByLabel("Efectivo contado real").fill("248000");
  await page.getByLabel("¿Qué pasó? (opcional)").fill("Faltó anotar un vuelto");
  await page.getByRole("button", { name: "Cerrar caja" }).click();
  await expectToast(page, "Caja cerrada");
  await expect(page.getByRole("heading", { name: "Abrir caja" })).toBeVisible();

  // Cierres: resultado, nota y detalle (ya no se puede anular nada)
  await page.getByRole("link", { name: "Ver cierres anteriores" }).click();
  const closing = page.getByRole("list", { name: "Cierres de caja" }).getByRole("listitem").filter({ hasText: "Faltó Gs. 2.000" }).first();
  await expect(closing).toContainText("Gs. 248.000");
  await closing.getByRole("button").first().click();
  await expect(closing).toContainText("Faltó anotar un vuelto");
  await expect(closing.getByRole("list", { name: "Ventas del turno" })).toContainText("Anulada: Prueba e2e");
  await expect(closing.getByRole("button", { name: /Anular/ })).toHaveCount(0);

  // Ventas del día: totales, filtros y detalle
  await page.getByRole("navigation", { name: "Historial" }).getByRole("link", { name: "Ventas" }).click();
  const sales = page.getByRole("list", { name: "Ventas del día" });
  await expect(sales.getByRole("listitem")).toHaveCount(2);
  await page.getByRole("combobox", { name: "Medio de pago" }).selectOption({ label: "Transferencia" });
  await expect(sales.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("status").filter({ hasText: "1 de 2" })).toBeVisible();
  await page.getByRole("button", { name: "Limpiar" }).click();
  await page.getByRole("combobox", { name: "Barbero" }).selectOption({ label: "Lucas" });
  await sales.getByRole("button", { name: new RegExp(`Ver #\\d+ ${name}`) }).click();
  const detail = page.getByRole("dialog");
  await expect(detail).toContainText("Cobró");
  await expect(detail.getByRole("list", { name: "Ítems de la venta" })).toContainText("Lucas");
  await expect(detail).toContainText("Transferencia");
  await expect(detail).toContainText("La caja de esta venta ya cerró: no se puede anular.");
  await page.keyboard.press("Escape");
  await page.getByRole("combobox", { name: "Estado" }).selectOption({ label: "Anuladas" });
  await expect(page.getByText("Nada con esos filtros")).toBeVisible();

  // Un día sin ventas
  await page.getByRole("button", { name: "Día anterior" }).click();
  await page.getByLabel("Día", { exact: true }).fill("2020-01-01");
  await expect(page.getByText("No hubo ventas ese día")).toBeVisible();
});

test("el cajero ve el historial de ventas y cierres, pero no anula", async ({ page }) => {
  await loginAt(page, "cajero@gus.test", "Casa Central");
  await page.goto("/mostrador/historial/ventas");
  await expect(page.getByRole("heading", { name: "Ventas del día" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Anular/ })).toHaveCount(0);
  await page.goto("/mostrador/historial/cierres");
  await expect(page.getByRole("heading", { name: "Cierres de caja" })).toBeVisible();
});
