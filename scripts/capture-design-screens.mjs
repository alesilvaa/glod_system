// Genera docs/design/screens/<ID>.png a partir de los HTML exportados de Stitch.
// Uso: node scripts/capture-design-screens.mjs   (usa el Chrome instalado, necesita internet para Tailwind CDN)
import { chromium } from "@playwright/test";
import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const dir = resolve("docs/design/screens");

/** Viewport según el dispositivo objetivo de cada pantalla (ver docs/screens.md). */
function viewportFor(id) {
  if (id.startsWith("4.")) return { width: 1920, height: 1080 }; // TV
  if (/celular|movil/.test(id) || /^[23]\./.test(id)) return { width: 390, height: 844 }; // celular
  if (id.startsWith("1.")) return { width: 1280, height: 800 }; // tablet mostrador
  return { width: 1440, height: 900 }; // escritorio
}

const browser = await chromium.launch({ channel: "chrome" });
for (const id of readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
  const viewport = viewportFor(id);
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  await page.goto("file://" + join(dir, id, "code.html"), { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(dir, `${id}.png`), fullPage: true });
  await page.close();
  console.log(`${id}.png  ${viewport.width}x${viewport.height}`);
}
await browser.close();
