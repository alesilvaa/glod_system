import { expect, test } from "@playwright/test";

test("la portada carga en español con la marca Glød y Manageopy", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("glod:intro", "1"));
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es-PY");
  await expect(page).toHaveTitle("Glød | Turnos, cobro y caja para barberías");
  await expect(page.getByRole("link", { name: "Glød, inicio" })).toHaveAttribute("href", "/");
  await expect(page.getByRole("link", { name: "Probá gratis 10 días" }).first()).toHaveAttribute("href", "/empezar");
  await expect(page.getByRole("link", { name: /Un producto de Manageopy/ })).toHaveAttribute("href", "https://www.manageopy.com/");
  await expect(page.getByRole("heading", { level: 1, name: "Del «¿quién sigue?» al cierre de caja." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver cómo funciona" })).toHaveAttribute("href", "#como");
  // Sin «GLØD» en ningún texto.
  expect(await page.locator("body").innerText()).not.toContain("GLØD");
});

test("#01: el interruptor da vuelta los cuadros", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("glod:intro", "1"));
  await page.goto("/");
  const section = page.getByRole("region", { name: "¿Quién era el último?" });
  await section.getByRole("button", { name: "Sin Glød" }).click();
  await expect(section.getByRole("button", { name: "Sin Glød" })).toHaveAttribute("aria-pressed", "true");
  await section.getByRole("button", { name: "Con Glød" }).click();
  await expect(section.getByText("Gs. 145.000")).toBeVisible();
});

test("#04: cada persona muestra su pantalla", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("glod:intro", "1"));
  await page.goto("/");
  const section = page.getByRole("region", { name: "Cada uno, en su pantalla." });
  await section.getByRole("tab", { name: /Barbero/ }).click();
  await expect(section.getByRole("tabpanel")).toHaveAccessibleName(/Barbero/);
  await expect(section.getByRole("img", { name: /Celular del barbero/ })).toBeVisible();
  await section.getByRole("tab", { name: /Barbero/ }).press("ArrowRight");
  await expect(section.getByRole("tab", { name: /Cliente/ })).toHaveAttribute("aria-selected", "true");
});

test("metadatos, robots y sitemap", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/$|:3000$/);
  const ld = await page.locator('script[type="application/ld+json"]').textContent();
  expect(ld).toContain('"SoftwareApplication"');
  expect(ld).toContain('"FAQPage"');
  const og = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect((await request.get(og!)).headers()["content-type"]).toBe("image/png");
  expect((await request.get("/robots.txt")).status()).toBe(200);
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/planes");
});

test("las páginas públicas responden sin sesión", async ({ page }) => {
  for (const path of ["/ingresar", "/recuperar-clave", "/planes", "/empezar", "/tv/demo-tv-casa-central", "/b/gus-peluqueria"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
  }
});
