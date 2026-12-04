import { expect, test } from "@playwright/test";

test("la portada carga en español con las marcas GLØD y Manageopy", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es-PY");
  await expect(page.getByRole("link", { name: "Probá gratis 10 días" })).toHaveAttribute("href", "/empezar");
  await expect(page.getByRole("link", { name: "Ingresar", exact: true })).toHaveAttribute("href", "/ingresar");
  const credit = page.getByRole("link", { name: "Un producto de Manageopy" }).first();
  await expect(credit).toHaveAttribute("href", "https://www.manageopy.com/");
  const wordmark = page.getByRole("link", { name: "GLØD, inicio" }).first();
  await expect(wordmark).toHaveText("GLØD", { ignoreCase: false });
  for (const logo of [wordmark.locator("img"), credit.locator("img")]) {
    await expect(logo).toHaveJSProperty("complete", true);
    expect(await logo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  }
  await expect(page.getByRole("heading", { level: 1, name: "Del «¿quién sigue?» al cierre de caja." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver un turno en acción" })).toHaveAttribute("href", "#como-funciona");
  await expect(page.getByRole("region", { name: "¿Quién era el último?" })).toContainText("Con ticket");
  await expect(page.getByRole("region", { name: "Tu mostrador, tus reglas." })).toContainText("Dos formas de llegar. Una sola fila.");
  await expect(page.getByRole("region", { name: "Atendé tus primeros turnos con GLØD" })).toContainText("Sin cobros automáticos");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("la portada permite explorar las áreas del panel", async ({ page }) => {
  await page.goto("/");
  const panel = page.getByRole("region", { name: "Panel interactivo de GLØD" });
  if (page.viewportSize()!.width <= 640) {
    await expect(panel.getByText("Próximo turno")).toBeVisible();
    await panel.getByRole("button", { name: "Explorar el panel" }).click();
  }
  await expect(panel.getByRole("heading", { name: "Tu negocio hoy" })).toBeVisible();
  await panel.getByRole("button", { name: "Mar, Gs. 810.000" }).click();
  await expect(panel.getByRole("status")).toHaveText("Mar · Gs. 810.000");
  await page.evaluate(() => document.fonts.ready);
  const initial = await panel.boundingBox();
  for (const [view, heading] of [
    ["Servicios", "Catálogo de servicios"],
    ["Equipo", "Equipo de la sucursal"],
    ["Turnos", "Fila del mostrador"],
    ["Caja", "Caja de hoy"],
    ["Reportes", "Reporte del día"],
  ]) {
    const option = panel.getByRole("button", { name: view, exact: true });
    await option.click();
    await expect(option).toHaveAttribute("aria-pressed", "true");
    await expect(panel.getByRole("heading", { name: heading })).toBeVisible();
    const bounds = await panel.boundingBox();
    expect(bounds!.height).toBeCloseTo(initial!.height, 1);
    expect(bounds!.width).toBeCloseTo(initial!.width, 1);
  }
});

test("la demo de la portada muestra el mismo turno en el celular y en la pantalla", async ({ page }) => {
  await page.goto("/#como-funciona");
  const demo = page.getByRole("region", { name: "Cada cliente sabe cuándo le toca" });
  const phone = demo.locator(".glod-demo-device--phone");
  const tv = demo.locator(".glod-demo-device--tv");
  const calling = tv.locator('section[aria-label="Ahora llamando"]');
  await expect(phone.getByText("Sacar mi número", { exact: true })).toBeVisible();
  await phone.getByRole("button", { name: "Sacar mi número", exact: true }).click();
  await expect(phone.getByText("#18", { exact: true })).toBeVisible();
  await expect(phone.getByText(/Espera aprox\. 15 min/)).toBeVisible();
  await demo.getByRole("button", { name: "Llamar al 18", exact: true }).click();
  await expect(phone.getByText("¡Te toca!", { exact: true })).toBeVisible();
  if (page.viewportSize()!.width <= 640) {
    await demo.getByRole("button", { name: "TV del local" }).click();
  }
  await expect(calling.getByText("#18", { exact: true })).toBeVisible();
  await expect(calling.getByText("Carlos", { exact: true })).toBeVisible();
  await demo.getByRole("button", { name: "Registrar el corte" }).click();
  await expect(demo.getByText("Pendiente de cobro", { exact: true })).toBeVisible();
  await expect(demo.getByText("Gs. 780.000", { exact: true })).toBeVisible();
  await demo.getByRole("button", { name: "Cobrar Gs. 50.000" }).click();
  await expect(demo.getByText("Cobrado en efectivo", { exact: true })).toBeVisible();
  await expect(demo.getByText("Gs. 830.000", { exact: true })).toBeVisible();
  const panel = page.getByRole("region", { name: "Panel interactivo de GLØD" });
  if (page.viewportSize()!.width <= 640) {
    await panel.getByRole("button", { name: "Explorar el panel" }).click();
  }
  await panel.getByRole("button", { name: "Caja", exact: true }).click();
  await expect(panel.locator(".panel-cash")).toContainText("Gs. 830.000");
  await panel.getByRole("button", { name: "Reportes" }).click();
  await expect(panel.locator(".panel-report")).toContainText("5 cortes");
  await demo.getByRole("button", { name: "Volver a empezar" }).click();
  await expect(phone.getByRole("button", { name: "Sacar mi número", exact: true })).toBeVisible();
  await expect(panel.locator(".panel-report")).toContainText("4 cortes");
});

test("las formas de recibir clientes muestran el origen de cada turno", async ({ page }) => {
  await page.goto("/#a-tu-medida");
  const section = page.locator("#a-tu-medida");
  const rows = section.getByRole("listitem");
  for (const [label, first, second] of [
    ["Mostrador", "Mostrador", "Mostrador"],
    ["Por QR", "QR", "QR"],
    ["Ambos", "Mostrador", "QR"],
  ]) {
    await section.getByRole("button", { name: label, exact: true }).click();
    await expect(rows.nth(0)).toContainText(first);
    await expect(rows.nth(1)).toContainText(second);
  }
});

test("la demo tiene una carga independiente y respeta el movimiento reducido", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let resume!: () => void;
  const hold = new Promise<void>((resolve) => { resume = resolve; });
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await hold;
    await route.continue();
  });
  try {
    await page.goto("/#como-funciona", { waitUntil: "commit" });
    const loader = page.getByRole("status").filter({ hasText: "Preparando el turno 18" });
    await expect(loader).toBeVisible();
    // El poste del loader no gira con movimiento reducido (la hélice solo se anima con no-preference).
    await expect(loader.locator(".glod-pole-helix").first()).toHaveCSS("animation-name", "none");
    await expect(page.getByRole("link", { name: "Ingresar", exact: true })).toBeVisible();
  } finally {
    resume();
  }
  await expect(page.getByRole("button", { name: "Sacar el número 18" })).toBeVisible();
  await expect(page.locator(".tour-loading")).toHaveCount(0);
  const movie = page.locator("#video-demo video");
  await movie.evaluate((video: HTMLVideoElement) => video.play());
  await expect.poll(() => movie.evaluate((video: HTMLVideoElement) => video.currentTime)).toBeGreaterThan(0);
  expect(await movie.evaluate((video: HTMLVideoElement) => video.duration)).toBeGreaterThan(16);
});

test("las páginas públicas responden sin sesión", async ({ page }) => {
  for (const path of ["/ingresar", "/recuperar-clave", "/planes", "/empezar", "/tv/demo-tv-casa-central", "/b/gus-peluqueria"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
  }
});
