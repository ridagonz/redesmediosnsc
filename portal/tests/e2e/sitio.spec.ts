import { expect, test } from "@playwright/test";
const activa = '[data-testid=carrusel] article[data-activa=true]';
test("carrusel: rota cada 6 s, pausa, flechas e indicadores", async ({ page }) => {
  await page.goto("/"); await page.mouse.move(5, 890); const l = () => page.locator(activa).getAttribute("aria-label"); expect(await l()).toBe("1 de 5"); await page.waitForTimeout(6900); expect(await l()).toBe("2 de 5");
  const c = page.getByTestId("carrusel"); await c.getByRole("button", { name: /Pausar/ }).click(); await page.mouse.move(5, 890); await page.waitForTimeout(6900); expect(await l()).toBe("2 de 5");
  await c.getByRole("button", { name: /siguiente/i }).click(); expect(await l()).toBe("3 de 5"); await c.getByRole("button", { name: /anterior/i }).click(); expect(await l()).toBe("2 de 5"); await c.getByRole("button", { name: /5/ }).first().click(); expect(await l()).toBe("5 de 5");
});
test("carrusel quieto con movimiento reducido", async ({ page }) => { await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/"); await page.mouse.move(5, 890); await page.waitForTimeout(6900); expect(await page.locator(activa).getAttribute("aria-label")).toBe("1 de 5"); });
test("proporción 70/30, menú fijo, cargar más, búsqueda y compartir", async ({ page }) => {
  await page.goto("/"); const w = (await page.getByTestId("carrusel").boundingBox())!.width / 1240; expect(w).toBeGreaterThan(0.6); expect(w).toBeLessThan(0.76);
  const u = page.getByTestId("ultimas"), n = await u.locator("article").count(); await u.getByRole("button", { name: /más/i }).click(); await expect.poll(() => u.locator("article").count()).toBeGreaterThan(n); const hrefs = await u.locator("article h3 a").evaluateAll((a) => a.map((x) => x.getAttribute("href"))); expect(new Set(hrefs).size).toBe(hrefs.length);
  await expect(page.getByTestId("menu")).toHaveAttribute("data-fijo", "true"); await expect(page.getByTestId("reloj")).toContainText(/en Colombia/);
  await page.goto("/"); await page.getByRole("searchbox").first().fill("carrusel"); await page.keyboard.press("Enter"); await expect(page).toHaveURL(/buscar\?q=carrusel/); await expect(page.locator("main article").first()).toBeVisible();
  await page.goto("/"); await page.locator(`${activa} h2 a`).click(); await expect(page).toHaveURL(/\/noticia\//); await expect(page.getByRole("link", { name: /WhatsApp/ }).first()).toHaveAttribute("href", /wa\.me|whatsapp/);
});
test("formulario de contacto llega a la redacción", async ({ page }) => {
  await page.goto("/contacto"); const f = page.locator("main form"); await f.getByLabel(/Nombre/).fill("Persona de prueba"); await f.getByLabel(/Correo/).fill("prueba@ejemplo.test"); await f.getByLabel(/Mensaje/).fill("Mensaje de prueba del formulario de contacto."); for (const c of await f.getByRole("checkbox").all()) await c.check(); await page.waitForTimeout(3500); await f.getByRole("button", { name: /Enviar/ }).click(); await expect(page.locator("main")).toContainText(/recib|enviad/i);
});
