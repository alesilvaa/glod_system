import { expect, test } from "@playwright/test";

test("la portada carga en español con la marca Glød", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es-PY");
  await expect(page.getByRole("link", { name: "Empezar gratis" })).toBeVisible();
});

test("las superficies por rol responden", async ({ page }) => {
  for (const path of ["/mostrador", "/mi-fila", "/panel", "/ingresar", "/tv/demo", "/b/demo", "/fila/demo"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
  }
});
