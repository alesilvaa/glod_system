import { expect, test } from "@playwright/test";

test("la portada carga en español con la marca Glød", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es-PY");
  await expect(page.getByRole("link", { name: "Empezar gratis" })).toHaveAttribute("href", "/empezar");
  await expect(page.getByRole("link", { name: "Ingresar", exact: true })).toHaveAttribute("href", "/ingresar");
  await expect(page.getByRole("link", { name: "Un producto de Manageopy" }).first()).toBeVisible();
  await expect(page.locator(".landing-hero-scene")).toHaveCSS("background-image", /barberia-glod\.webp/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("la demo de la portada muestra el mismo turno en el celular y en la pantalla", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Ver cómo funciona", exact: true }).click();
  await expect(page).toHaveURL(/#como-funciona$/);
  const demo = page.getByRole("region", { name: "Del QR al sillón" });
  await demo.getByRole("button", { name: "Sacar mi número de prueba" }).click();
  await expect(demo.getByText("#07", { exact: true })).toHaveCount(1);
  await expect(demo.getByText("Faltan 2 personas · ~15 min")).toBeVisible();
  await demo.getByRole("button", { name: "Simular el llamado" }).click();
  await expect(demo.getByText("#07", { exact: true })).toHaveCount(2);
  await expect(demo.getByText("¡Te toca!", { exact: true })).toBeVisible();
  await demo.getByRole("button", { name: "Volver a empezar" }).click();
  await expect(demo.getByRole("button", { name: "Sacar mi número de prueba" })).toBeVisible();
  await expect(demo.getByText("#07", { exact: true })).toHaveCount(0);
});

test("las páginas públicas responden sin sesión", async ({ page }) => {
  for (const path of ["/ingresar", "/recuperar-clave", "/planes", "/empezar", "/tv/demo-tv-casa-central", "/b/gus-peluqueria"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
  }
});
