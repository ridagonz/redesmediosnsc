import { expect, type Page } from "@playwright/test";
export const run = Date.now().toString(36);
export async function login(page: Page, email = process.env.E2E_EMAIL ?? "admin@nsc.test", password = process.env.E2E_PASSWORD ?? "clave-local-123") {
  await page.goto("/admin/entrar"); await page.getByLabel("Correo").fill(email); await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click(); await expect(page).toHaveURL(/\/admin$/);
}
export async function nueva(page: Page, title: string, body = "Primer párrafo de la prueba.") {
  await page.goto("/admin/noticias/nueva"); await page.getByLabel("Titular", { exact: false }).first().fill(title);
  await page.getByLabel("Entradilla").first().fill("Entradilla de prueba"); await page.getByTestId("editor").locator("[contenteditable]").fill(body);
  await page.getByLabel("Categoría").selectOption({ label: "Colombia" });
}
