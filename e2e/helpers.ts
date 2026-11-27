import { expect, type Page } from "@playwright/test";

// Usuarios de supabase/seed.sql (solo base local). Requiere `supabase db reset`.
export const PASSWORD = "glod-demo-1234";

export async function login(page: Page, email: string, next?: string) {
  await page.goto(next ? `/ingresar?next=${encodeURIComponent(next)}` : "/ingresar");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Ingresar" }).click();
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
