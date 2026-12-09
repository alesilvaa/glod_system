import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("sin sesión, las superficies internas mandan a ingresar", async ({ page }) => {
  await page.goto("/mostrador");
  await expect(page).toHaveURL(/\/ingresar\?next=%2Fmostrador$/);
});

test("credenciales incorrectas muestran un error en español", async ({ page }) => {
  await page.goto("/ingresar");
  await page.getByLabel("Correo electrónico").fill("cajero@gus.test");
  await page.getByLabel("Contraseña", { exact: true }).fill("incorrecta");
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page.getByText("Correo o contraseña incorrectos.")).toBeVisible();
});

test("cajero con una sola sucursal entra directo al mostrador", async ({ page }) => {
  await login(page, "cajero@gus.test");
  await expect(page).toHaveURL(/\/mostrador$/);
  await expect(page.getByText("Gus Peluquería · Casa Central · Cajero").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Pantalla TV" })).toHaveAttribute("href", "/tv/demo-tv-casa-central");
});

test("vuelve a la página pedida después de ingresar", async ({ page }) => {
  await login(page, "cajero@gus.test", "/mostrador/caja/apertura");
  await expect(page).toHaveURL(/\/mostrador\/caja\/apertura$/);
});

test("dueño elige sucursal y llega al panel con el banner de prueba", async ({ page }) => {
  await login(page, "dueno@gus.test");
  await expect(page).toHaveURL(/\/elegir-sucursal$/);
  await expect(page.getByText("Tu cuenta tiene acceso a 2 sucursales.")).toBeVisible();
  await page.getByRole("button", { name: /Lambaré/ }).click();
  await expect(page).toHaveURL(/\/panel$/);
  await expect(page.getByText("Gus Peluquería · Lambaré · Dueño").filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/Prueba gratis: te quedan \d+ días \(hasta el/)).toBeVisible();
});

test("con varias sucursales, vuelve a la página pedida después de elegir", async ({ page }) => {
  await login(page, "dueno@gus.test", "/panel/servicios");
  await expect(page).toHaveURL(/\/elegir-sucursal\?next=/);
  await page.getByRole("button", { name: /Casa Central/ }).click();
  await expect(page).toHaveURL(/\/panel\/servicios$/);
});

test("barbero no puede ver el panel del dueño", async ({ page }) => {
  await login(page, "gustavo@gus.test");
  await expect(page).toHaveURL(/\/mi-fila$/);
  await page.goto("/panel");
  await expect(page.getByText("No tenés permiso para ver esto")).toBeVisible();
});

test("otro negocio no ve nada de Gus Peluquería", async ({ page }) => {
  await login(page, "otro@otra.test");
  await expect(page).toHaveURL(/\/panel$/);
  await expect(page.getByText("Otra Barbería · Centro · Dueño").filter({ visible: true })).toBeVisible();
  await page.goto("/elegir-sucursal");
  await expect(page.getByText("Gus Peluquería")).toHaveCount(0);
  await expect(page.getByText("Tu cuenta tiene acceso a 1 sucursal.")).toBeVisible();
});

test("salir cierra la sesión", async ({ page }) => {
  await login(page, "cajero@gus.test");
  await expect(page).toHaveURL(/\/mostrador$/);
  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL(/\/ingresar$/);
  await page.goto("/mostrador");
  await expect(page).toHaveURL(/\/ingresar/);
});

test("recuperar clave no revela si el correo existe", async ({ page }) => {
  await page.goto("/recuperar-clave");
  await page.getByLabel("Correo electrónico").fill("nadie@ejemplo.com");
  await page.getByRole("button", { name: "Enviar enlace" }).click();
  await expect(page.getByRole("status")).toContainText("Si el correo está registrado");
});
