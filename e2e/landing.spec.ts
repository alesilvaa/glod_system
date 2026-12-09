import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/** Precios activos directo de la tabla plans (misma base que usa la app). */
async function plansFromDb(): Promise<{ code: string; price_gs: number }[]> {
  const env = Object.fromEntries(
    readFileSync(".env.local", "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#"))
      .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; }),
  );
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const res = await fetch(`${url}/rest/v1/plans?active=eq.true&select=code,price_gs&order=sort`, { headers: { apikey: key } });
  return res.json();
}

const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/** Sin loader: simula que ya se vio en esta sesión. */
async function open(page: Page, path = "/") {
  await page.addInitScript(() => sessionStorage.setItem("glod:intro", "1"));
  await page.goto(path);
}

const WIDTHS = [375, 768, 1024, 1440];

for (const width of WIDTHS) {
  test.describe(`portada a ${width} px`, () => {
    test.use({ viewport: { width, height: width < 768 ? 812 : 900 } });
    // 375 corre con el celular (táctil); el resto con el escritorio.
    test.beforeEach(({}, info) => test.skip(info.project.name !== (width < 768 ? "celular" : "escritorio")));

    test("sin scroll horizontal, CTA principal visible sin scroll y sin texto menor a 14 px", async ({ page }) => {
      await open(page);
      const cta = page.locator("main").getByRole("link", { name: "Probá gratis 10 días" }).first();
      await expect(cta).toBeInViewport();
      await expect(cta).toHaveAttribute("href", "/empezar");
      // Recorre toda la página para que entren las animaciones.
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < height; y += 500) await page.mouse.wheel(0, 500);
      await page.waitForTimeout(800);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const small = await page.evaluate(() => {
        const bad: string[] = [];
        for (const el of document.querySelectorAll<HTMLElement>("body *")) {
          if (!el.closest(".gl") || el.closest(".sr-only, [hidden], .gl-loader")) continue;
          const ownText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
          if (!ownText) continue;
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height || getComputedStyle(el).visibility === "hidden") continue;
          const size = parseFloat(getComputedStyle(el).fontSize);
          if (size < 14) bad.push(`${size}px «${el.textContent!.trim().slice(0, 30)}»`);
        }
        return bad;
      });
      expect(small).toEqual([]);
    });

    test("precios iguales a los de la tabla plans", async ({ page }) => {
      const plans = await plansFromDb();
      expect(plans.length).toBeGreaterThan(0);
      await open(page, "/#precios");
      for (const p of plans) {
        await expect(page.getByTestId(`precio-${p.code}`)).toContainText(`Gs. ${thousands(p.price_gs)}`);
      }
    });
  });
}

test.describe("celular", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "celular"));

  test("el menú abre a pantalla completa, con Precios primero, y lleva a Precios", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Abrir menú" }).click();
    const menu = page.getByRole("navigation", { name: "Menú" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("link").first()).toHaveText("Precios");
    await menu.getByRole("link", { name: "Precios" }).click();
    await expect(menu).toBeHidden();
    await expect(page.locator("#precios")).toBeInViewport();
  });

  test("la barra fija aparece al pasar el hero y se oculta en el cierre", async ({ page }) => {
    await open(page);
    const bar = page.locator(".gl-sbar");
    await expect(bar).not.toHaveAttribute("data-show");
    await page.locator("#como").scrollIntoViewIfNeeded();
    await expect(bar).toHaveAttribute("data-show", "");
    await expect(bar.getByRole("link", { name: "Probá gratis 10 días" })).toBeInViewport();
    await page.getByRole("heading", { name: "Atendé tus primeros turnos con Glød" }).scrollIntoViewIfNeeded();
    await expect(bar).not.toHaveAttribute("data-show");
  });
});

test.describe("loader", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "escritorio"));

  test("sale en la primera visita, se saltea con una tecla y no vuelve en la misma sesión", async ({ page }) => {
    await page.goto("/");
    const loader = page.locator("#gl-loader");
    // El hero ya está dibujado debajo (viene del servidor).
    await expect(page.getByRole("heading", { level: 1, name: "Del «¿quién sigue?» al cierre de caja." })).toBeAttached();
    await page.keyboard.press("Escape");
    await expect(loader).toHaveCount(0);
    await page.reload();
    await expect(page.locator("#gl-loader")).not.toHaveAttribute("data-on");
  });

  test("con movimiento reducido es un fundido y se va solo", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("#gl-loader")).toHaveCount(0, { timeout: 2000 });
  });
});
