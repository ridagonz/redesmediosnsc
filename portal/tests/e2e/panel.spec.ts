import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { login, nueva, run } from "./ayuda";
test.beforeEach(async ({ page }) => { page.on("pageerror", (e) => { throw e; }); });

test("crear, editar, publicar y eliminar una noticia", async ({ page, browser }) => {
  const t = `Prueba completa ${run}`, pub = await (await browser.newContext()).newPage(); await login(page); await nueva(page, t);
  // Imagen subida desde el computador
  await page.getByRole("button", { name: "Elegir imagen" }).click(); const up = page.getByTestId("subir-image");
  await page.getByRole("dialog").getByText("Subir", { exact: false }).first().click();
  await up.locator("input[type=file]").setInputFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer: await sharp({ create: { width: 1800, height: 1100, channels: 3, background: "#246" } }).jpeg().toBuffer() });
  await up.getByLabel("Descripción").fill("Foto de prueba"); await up.getByLabel("Crédito").fill("Archivo de prueba"); await up.getByRole("button", { name: "Subir imagen" }).click();
  await expect(page.getByTestId("portada-noticia")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Guardar", exact: true }).click(); await expect(page).toHaveURL(/\/admin\/noticias\/[0-9a-f-]{36}/); const admin = page.url();
  // Persiste al recargar
  await page.reload(); await expect(page.getByLabel("Titular").first()).toHaveValue(t); await expect(page.getByTestId("editor")).toContainText("Primer párrafo"); await expect(page.getByTestId("portada-noticia")).toBeVisible();
  // Publica y se ve en el sitio
  await page.getByRole("button", { name: "Publicar", exact: true }).click(); await expect(page.getByTestId("ver-publica")).toBeVisible(); const url = (await page.getByTestId("ver-publica").getAttribute("href"))!;
  await pub.goto(url); await expect(pub.getByRole("heading", { level: 1 })).toHaveText(t); await expect(pub.getByTestId("noticia")).toContainText("Primer párrafo"); await expect(pub.getByTestId("noticia")).toContainText("Archivo de prueba");
  await pub.goto("/"); await expect(pub.getByRole("link", { name: t }).first()).toBeVisible();
  // Edita ya publicada
  await page.getByLabel("Titular").first().fill(`${t} corregida`); await page.getByRole("button", { name: "Guardar cambios" }).click(); await expect(page.getByText(/guardad/i).first()).toBeVisible();
  await page.reload(); await expect(page.getByLabel("Titular").first()).toHaveValue(`${t} corregida`); await expect(page.getByTestId("historial").locator("li").nth(1)).toBeVisible();
  await pub.goto(url); await expect(pub.getByRole("heading", { level: 1 })).toHaveText(`${t} corregida`);
  // Elimina, desaparece y se recupera
  await page.getByRole("button", { name: "Eliminar", exact: true }).click(); await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click(); await expect(page).toHaveURL(/\/admin\/noticias$/);
  expect((await pub.goto(url))!.status()).toBe(404); await pub.goto("/"); await expect(pub.getByText(`${t} corregida`)).toHaveCount(0);
  await page.goto("/admin/noticias?estado=papelera"); await page.getByTestId("lista-noticias").locator("li", { hasText: t }).getByRole("button", { name: "Recuperar" }).click(); await expect(page.getByText("Recuperada como borrador")).toBeVisible(); await page.goto(admin); await expect(page.getByRole("button", { name: "Publicar", exact: true })).toBeVisible();
});

test("programar en hora de Colombia desde otra zona horaria", async ({ page }) => {
  await login(page); await nueva(page, `Programada panel ${run}`); await page.getByRole("button", { name: "Programar" }).click();
  await page.getByLabel("Fecha y hora de Colombia").fill("2030-01-15T18:30"); await page.getByRole("dialog").getByRole("button", { name: "Programar" }).click();
  await expect(page.getByText(/15 de enero de 2030, 6:30/).first()).toBeVisible(); await expect(page.getByRole("button", { name: "Publicar ya" })).toBeVisible();
});

test("carrusel: reordenar en el panel cambia la portada", async ({ page, browser }) => {
  await login(page); await page.goto("/admin/portada"); const list = page.getByTestId("carrusel-admin").locator("li"); await expect(list).toHaveCount(5); const second = (await list.nth(1).locator(".font-semibold").first().textContent())!.trim();
  const handle = list.nth(1).getByRole("button").first(); await handle.focus(); await page.keyboard.press("Space"); await page.waitForTimeout(250); await page.keyboard.press("ArrowUp"); await page.waitForTimeout(250); await page.keyboard.press("Space");
  await expect(page.getByText("Orden del carrusel guardado")).toBeVisible(); await page.reload(); await expect(list.first()).toContainText(second);
  const pub = await (await browser.newContext()).newPage(); await pub.goto("/"); await expect(pub.getByTestId("carrusel").locator("article").first()).toContainText(second);
  // Arrastre con mouse para devolver el orden
  const a = (await list.nth(1).getByRole("button").first().boundingBox())!, b = (await list.nth(0).getByRole("button").first().boundingBox())!; await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down(); await page.mouse.move(b.x + 5, b.y - 4, { steps: 12 }); await page.mouse.up();
  await page.waitForTimeout(800); await page.reload(); await expect(list.nth(1)).toContainText(second);
});

test("última hora, categoría y bloque se administran", async ({ page, browser }) => {
  await login(page); const pub = await (await browser.newContext()).newPage(); await nueva(page, `Urgente ${run}`); await page.getByLabel("Última hora").check(); await page.getByRole("button", { name: "Publicar", exact: true }).click(); await expect(page.getByTestId("ver-publica")).toBeVisible();
  await pub.goto("/"); await expect(pub.getByTestId("ultima-hora")).toContainText(`Urgente ${run}`);
  await page.getByLabel("Última hora").uncheck(); await page.getByRole("button", { name: "Guardar cambios" }).click(); await expect(page.getByText(/guardad/i).first()).toBeVisible(); await pub.goto("/"); await expect(pub.getByTestId("ultima-hora")).not.toContainText(`Urgente ${run}`);
  await page.goto("/admin/categorias"); await page.getByRole("button", { name: "Crear categoría" }).click(); await page.getByRole("dialog").getByLabel("Nombre").first().fill(`Salud ${run}`); await page.getByRole("dialog").getByRole("button", { name: "Crear" }).click(); await expect(page.getByText(`Salud ${run}`)).toBeVisible();
  await pub.goto("/"); await expect(pub.getByTestId("menu").getByRole("link", { name: `Salud ${run}` })).toBeVisible();
  await page.locator("li", { hasText: `Salud ${run}` }).getByRole("button", { name: "Eliminar" }).click(); await page.getByRole("dialog").getByRole("button", { name: /liminar/ }).click(); await expect(page.getByText("Categoría eliminada")).toBeVisible();
});

test("noticia desde un enlace: borrador, alertas y duplicado", async ({ page }) => {
  await login(page); const u = `http://127.0.0.1:4555/noticia-e2e-${run}`; await page.goto("/admin/importar"); await page.getByLabel("Enlace", { exact: true }).fill(u); await page.getByRole("button", { name: "Crear borrador" }).click();
  const dup = page.getByTestId("duplicado"), force = page.getByRole("button", { name: "Crear de todas formas" }); await expect(dup.or(page.getByTestId("revision-ia"))).toBeVisible({ timeout: 20_000 }); if (await force.isVisible()) await force.click();
  await expect(page).toHaveURL(/\/admin\/noticias\/[0-9a-f-]{36}/); await expect(page.getByTestId("revision-ia")).toContainText("999"); await expect(page.getByTestId("revision-ia")).toContainText("Pedro Inventado"); await expect(page.getByText(/En revisión/i).first()).toBeVisible();
  await page.goto("/admin/importar"); await page.getByLabel("Enlace", { exact: true }).fill(u); await page.getByRole("button", { name: "Crear borrador" }).click(); await expect(dup).toBeVisible();
});

test("el redactor envía a revisión y no puede publicar", async ({ page, browser }) => {
  await login(page); await page.goto("/admin/usuarios"); await page.getByRole("button", { name: "Crear usuario" }).click(); const d = page.getByRole("dialog"), mail = `r${run}@nsc.test`; await d.getByLabel("Nombre").fill("Redactor de prueba"); await d.getByLabel("Correo").fill(mail); await d.getByLabel(/Rol/).selectOption("redactor"); await d.getByRole("button", { name: "Crear" }).click();
  const pass = (await page.getByTestId("secreto").textContent())!.trim(); const r = await (await browser.newContext()).newPage(); await login(r, mail, pass); await nueva(r, `Del redactor ${run}`); await expect(r.getByRole("button", { name: "Publicar", exact: true })).toHaveCount(0); await r.getByRole("button", { name: "Enviar a revisión" }).click(); await expect(r.getByText(/En revisión/i).first()).toBeVisible();
  for (const p of ["usuarios", "ajustes", "integraciones", "portada", "pauta"]) { await r.goto(`/admin/${p}`); await expect(r.getByRole("heading", { level: 1 })).not.toHaveText(/Usuarios|Ajustes|Integraciones|Portada|Pauta/); }
  await page.goto("/admin/noticias?estado=review"); await expect(page.getByTestId("lista-noticias")).toContainText(`Del redactor ${run}`);
});

test("todas las pantallas del panel abren sin errores ni desborde", async ({ page }) => {
  await login(page); const bad: string[] = []; page.on("console", (m) => m.type() === "error" && bad.push(m.text()));
  for (const w of [1366, 390]) { await page.setViewportSize({ width: w, height: 850 }); for (const p of ["", "/noticias", "/noticias/nueva", "/importar", "/portada", "/categorias", "/etiquetas", "/multimedia", "/mensajes", "/pauta", "/paginas", "/paginas/contacto", "/usuarios", "/integraciones", "/ajustes", "/cuenta"]) { const res = await page.goto(`/admin${p}`); expect(res!.status(), p).toBe(200); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); const o = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) bad.push(`${p} desborda ${o}px a ${w}`); if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/a${w}${p.replaceAll("/", "-") || "-inicio"}.png`, fullPage: true }); } }
  expect(bad).toEqual([]);
});
