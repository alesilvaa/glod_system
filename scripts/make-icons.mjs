// Genera public/icons/icon-{192,512}.png (marcador hasta tener logo final). Uso: node scripts/make-icons.mjs
import { chromium } from "@playwright/test";
const browser = await chromium.launch({ channel: "chrome" });
for (const size of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;background:#0F296B;color:#fff;font:700 ${Math.round(size * 0.42)}px 'Helvetica Neue',Arial,sans-serif;letter-spacing:-0.02em">Gø</body>`);
  await page.screenshot({ path: `public/icons/icon-${size}.png` });
  await page.close();
}
await browser.close();
