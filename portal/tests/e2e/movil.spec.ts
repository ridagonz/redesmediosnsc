import { expect, test } from "@playwright/test";
test("celular: carrusel a todo el ancho con deslizamiento táctil y menú", async ({ page }) => {
  await page.goto("/"); const c = page.getByTestId("carrusel"), b = (await c.boundingBox())!; expect(b.width).toBeGreaterThanOrEqual(389); const l = () => page.locator("[data-testid=carrusel] article[data-activa=true]").getAttribute("aria-label");
  const cdp = await page.context().newCDPSession(page), y = b.y + 120, tch = (type: string, x?: number) => cdp.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints: x ? [{ x, y }] : [] });
  await tch("touchStart", 320); for (const x of [260, 180, 90]) await tch("touchMove", x); await tch("touchEnd"); await expect.poll(l).toBe("2 de 5"); expect(page.url()).toMatch(/3000\/$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Abrir el menú" }).click(); await page.getByRole("dialog").getByRole("link", { name: "Política", exact: true }).click(); await expect(page).toHaveURL(/politica$/); await expect(page.getByRole("heading", { level: 1 })).toHaveText("Política");
});
