import { expect, test } from "@playwright/test";
import { expectToast, loginAt } from "./helpers";

// Circuito del día en Lambaré (no comparte fila ni caja con otros tests). Requiere `supabase db reset`.
test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "tablet", "El circuito de caja se prueba en serie en el viewport de mostrador");
});

test("abrir caja → atender → cobrar dividido → vender producto → egreso → anular → cerrar → historial", async ({ page }) => {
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
  // El encargado usa el menú lateral (agrupado): Atención → Fila, Cobro, Caja; Registros → Ventas
  const menu = page.getByRole("navigation", { name: "Panel" });
  await menu.getByRole("link", { name: /^Fila/ }).click();
  await page.getByRole("button", { name: "Dar número" }).click();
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
  await expect(account.getByRole("button", { name: "Cobrar Gs. 95.000 · Efectivo" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sumar Aceite para barba" })).toBeDisabled(); // sin stock en Lambaré
  await account.getByRole("button", { name: "Dividir pago" }).click();
  await account.getByLabel("Monto del primer pago").fill("50000");
  await account.getByRole("radiogroup", { name: "Pago 2" }).getByRole("radio", { name: "Transferencia" }).click();
  await account.getByRole("button", { name: "Cobrar Gs. 95.000 · Dividido" }).click();
  await expectToast(page, new RegExp(`Cobrado #\\d+ ${name} · Gs\\. 95\\.000`));

  // Vender producto (sin turno) con vuelto de un toque
  await page.getByRole("button", { name: "Vender producto" }).click();
  const sale = page.getByRole("dialog");
  await sale.getByRole("button", { name: "Sumar una Pomada mate" }).click();
  await sale.getByRole("button", { name: "50.000", exact: true }).click();
  await expect(sale.getByRole("status")).toContainText("Gs. 5.000");
  await sale.getByRole("button", { name: "Cobrar Gs. 45.000 · Efectivo" }).click();
  await expectToast(page, "Cobrado Venta · Gs. 45.000");
  await page.getByRole("button", { name: "Vender producto" }).click();
  await expect(page.getByRole("dialog").getByRole("list", { name: "Productos" })).toContainText("quedan 2");
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar" }).click();

  // Caja: egreso, anulación y cierre sin diferencia
  await menu.getByRole("link", { name: /^Caja/ }).click();
  await page.getByRole("button", { name: "Registrar movimiento" }).click();
  const movement = page.getByRole("dialog");
  await expect(movement.getByRole("radio", { name: "Egreso" })).toHaveAttribute("aria-checked", "true");
  await movement.getByLabel("Monto", { exact: true }).fill("15000");
  await movement.getByLabel("Motivo").fill("Insumos");
  await movement.getByRole("button", { name: "Guardar" }).click();
  await expectToast(page, "Movimiento registrado");
  await expect(page.getByText("Gs. 280.000")).toBeVisible(); // 200.000 + 50.000 + 45.000 − 15.000

  await page.getByRole("button", { name: "Acciones: Venta de productos · Gs. 45.000" }).click();
  await page.getByRole("menuitem", { name: "Anular venta" }).click();
  await page.getByRole("dialog").getByLabel("Motivo").fill("Prueba e2e");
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
  await page.getByRole("navigation", { name: "Caja" }).getByRole("link", { name: "Cierres anteriores" }).click();
  const closing = page.getByRole("table", { name: "Cierres de caja" }).getByRole("row").filter({ hasText: "Faltó Gs. 2.000" }).first();
  await expect(closing).toContainText("Gs. 248.000");
  await closing.getByRole("button", { name: /^Ver cierre del/ }).click();
  const closingSheet = page.getByRole("dialog");
  await expect(closingSheet).toContainText("Faltó anotar un vuelto");
  await expect(closingSheet.getByRole("list", { name: "Ventas del turno" })).toContainText("Anulada: Prueba e2e");
  await expect(closingSheet.getByRole("button", { name: /Anular/ })).toHaveCount(0);
  await page.keyboard.press("Escape");

  // Ventas del día: totales, filtros y detalle
  await menu.getByRole("link", { name: "Ventas" }).click();
  const sales = page.getByRole("table", { name: "Ventas del día" });
  const saleRows = sales.getByRole("button", { name: /^Ver / });
  await expect(saleRows).toHaveCount(2);
  await page.getByRole("combobox", { name: "Medio de pago" }).selectOption({ label: "Transferencia" });
  await expect(saleRows).toHaveCount(1);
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
  await expect(page.getByText("Nada coincide con los filtros")).toBeVisible();

  // Un día sin ventas
  await page.getByRole("button", { name: "Día anterior" }).click();
  await page.getByLabel("Día", { exact: true }).fill("2020-01-01");
  await expect(page.getByText("No hubo ventas ese día")).toBeVisible();
});

test("el cajero ve el historial de ventas y cierres, pero no anula", async ({ page }) => {
  await loginAt(page, "cajero@gus.test", "Casa Central");
  await page.goto("/mostrador/ventas");
  await expect(page.getByRole("heading", { name: "Ventas del día" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Anular/ })).toHaveCount(0);
  await page.goto("/mostrador/caja/cierres");
  await expect(page.getByRole("heading", { name: "Cierres de caja" })).toBeVisible();
});
