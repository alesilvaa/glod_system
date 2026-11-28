import { expect, type Page } from "@playwright/test";

// Usuarios de supabase/seed.sql (solo base local). Requiere `supabase db reset`.
export const PASSWORD = "glod-demo-1234";

export async function login(page: Page, email: string, next?: string) {
  await page.goto(next ? `/ingresar?next=${encodeURIComponent(next)}` : "/ingresar");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/ingresar"));
}

/** Ingresa y, si hay que elegir, entra a la sucursal indicada. */
export async function loginAt(page: Page, email: string, branch: string) {
  await login(page, email);
  await page.waitForURL((url) => !url.pathname.startsWith("/ingresar"));
  if (page.url().endsWith("/elegir-sucursal")) {
    await page.getByRole("button", { name: new RegExp(branch) }).click();
    await page.waitForURL((url) => !url.pathname.startsWith("/elegir-sucursal"));
  }
}

export async function expectToast(page: Page, text: string | RegExp) {
  await expect(page.getByText(text).first()).toBeVisible();
}

const MAILPIT = "http://127.0.0.1:54324";

/** Último correo recibido por `to` en Mailpit (Supabase local) y el enlace de acción que trae. */
export async function lastEmailLink(to: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const { messages } = (await res.json()) as { messages: { ID: string }[] };
    if (messages?.length) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json()) as { HTML: string };
      const href = msg.HTML.match(/href="([^"]*token_hash[^"]*)"/)?.[1];
      if (href) return href.replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No llegó el correo a ${to}`);
}
