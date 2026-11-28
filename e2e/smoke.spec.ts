import { expect, test } from "@playwright/test";

test("la portada carga en español con la marca Glød", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es-PY");
  await expect(page.getByRole("link", { name: "Empezar gratis" })).toBeVisible();
});

test("las páginas públicas responden sin sesión", async ({ page }) => {
  for (const path of ["/ingresar", "/recuperar-clave", "/planes", "/empezar", "/tv/demo-tv-casa-central", "/b/gus-peluqueria"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
  }
});
