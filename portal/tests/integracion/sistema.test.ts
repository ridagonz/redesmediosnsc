// Contra el portal compilado (puerto 3000), el Supabase local y tests/simulador.mjs
import { createHash, createHmac, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
const env = process.env, URL_ = env.NEXT_PUBLIC_SUPABASE_URL!, PUB = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, SITE = "http://localhost:3000", MOCK = "http://127.0.0.1:4555";
if (!/127\.0\.0\.1|localhost/.test(URL_)) throw new Error("Estas pruebas solo corren contra el Supabase local.");
const mk = (k: string) => createClient(URL_, k, { auth: { persistSession: false } });
const root = mk(env.SUPABASE_SECRET_KEY!), anon = mk(PUB), run = randomUUID().slice(0, 8);
const users: Record<string, { id: string; db: SupabaseClient }> = {};
let cat = "", key = "", readKey = "";
const call = async (method: string, path: string, body?: unknown, k = key) => { const r = await fetch(`${SITE}/api/v1${path}`, { method, headers: { Authorization: `Bearer ${k}`, ...(body && !(body instanceof FormData) ? { "Content-Type": "application/json" } : {}) }, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined }); return { status: r.status, json: await r.json().catch(() => null) }; };
const page = async (p: string) => { const r = await fetch(SITE + p); return { status: r.status, html: await r.text() }; };

beforeAll(async () => {
  for (const role of ["admin", "editor", "redactor", "otro"]) {
    const email = `${role}-${run}@nsc.test`, { data } = await root.auth.admin.createUser({ email, password: "prueba-local-1", email_confirm: true });
    await root.from("profiles").insert({ id: data.user!.id, full_name: `Prueba ${role}`, role: role === "otro" ? "redactor" : role });
    const db = mk(PUB); await db.auth.signInWithPassword({ email, password: "prueba-local-1" }); users[role] = { id: data.user!.id, db };
  }
  cat = (await root.from("categories").select("id").eq("slug", "colombia").single()).data!.id;
  key = `nsc_${randomUUID()}`; readKey = `nsc_${randomUUID()}`;
  const h = (k: string) => createHash("sha256").update(k).digest("hex");
  await root.from("api_keys").insert([{ name: run, prefix: "p", key_hash: h(key), scopes: ["articles:read", "articles:write", "articles:publish", "categories:write"] }, { name: `${run}r`, prefix: "p", key_hash: h(readKey), scopes: ["articles:read"] }]);
});
afterAll(async () => {
  await root.from("articles").delete().ilike("title", `%${run}%`); await root.from("articles").delete().ilike("title", "%Villa Ejemplo%");
  await root.from("api_keys").delete().like("name", `${run}%`); await root.from("webhooks").delete().eq("name", run); await root.from("categories").delete().like("name", `%${run}%`);
  for (const u of Object.values(users)) await root.auth.admin.deleteUser(u.id);
});

describe("permisos en la base de datos", () => {
  const art = (o = {}) => ({ title: `Permisos ${run} ${randomUUID().slice(0, 4)}`, slug: `p-${randomUUID()}`, body_html: "<p>x</p>", category_id: cat, ...o });
  it("el público no ve borradores, programadas ni datos internos, y no escribe", async () => {
    const d = art(), f = art({ status: "published", published_at: new Date(Date.now() + 864e5).toISOString() });
    const one = (x: object) => root.from("articles").insert(x).select("id,status").single(); const ins = { data: [(await one(d)).data!, (await one(f)).data!] }; expect(ins.data!.map((x) => x.status)).toEqual(["draft", "scheduled"]);
    expect((await anon.from("articles").select("id").in("id", ins.data!.map((x) => x.id))).data).toEqual([]);
    expect((await anon.from("articles").select("ai_meta")).error).toBeTruthy();
    expect((await anon.from("articles").insert(art())).error).toBeTruthy();
    for (const t of ["api_keys", "webhooks", "submissions", "article_revisions", "view_events"]) { const r = await anon.from(t).select("*"); expect(r.error || !r.data?.length, t).toBeTruthy(); }
    expect((await anon.rpc("register_view", { p_article: ins.data![0].id, p_visitor: "x" })).error).toBeTruthy();
  });
  it("el redactor crea y edita lo suyo, pero no publica ni toca lo ajeno", async () => {
    const { db, id } = users.redactor;
    const mine = await db.from("articles").insert(art({ is_breaking: true, is_sponsored: true })).select("id,author_id,is_breaking,is_sponsored").single();
    expect(mine.data).toMatchObject({ author_id: id, is_breaking: false, is_sponsored: false });
    expect((await db.from("articles").update({ title: `Editado ${run}` }).eq("id", mine.data!.id).select("id")).data).toHaveLength(1);
    expect((await db.from("articles").update({ status: "published" }).eq("id", mine.data!.id)).error).toBeTruthy();
    await db.from("articles").update({ status: "published", view_count: 9 }).eq("id", mine.data!.id);
    await db.from("articles").update({ is_breaking: true, view_count: 9 }).eq("id", mine.data!.id);
    expect((await root.from("articles").select("status,view_count,is_breaking").eq("id", mine.data!.id).single()).data).toEqual({ status: "draft", view_count: 0, is_breaking: false });
    expect((await users.otro.db.from("articles").update({ title: "robo" }).eq("id", mine.data!.id).select("id")).data).toEqual([]);
    expect((await users.otro.db.from("articles").select("id").eq("id", mine.data!.id)).data).toEqual([]);
    expect((await db.from("articles").delete().eq("id", mine.data!.id).select("id")).data ?? []).toEqual([]);
    expect((await db.rpc("set_carousel", { ids: [mine.data!.id] })).error).toBeTruthy();
    expect((await db.from("settings").update({ value: {} }).eq("key", "site").select("key")).data ?? []).toEqual([]);
  });
  it("nadie se asciende; el editor publica pero no administra usuarios", async () => {
    for (const r of ["redactor", "editor"]) { await users[r].db.from("profiles").update({ role: "admin" }).eq("id", users[r].id); expect((await root.from("profiles").select("role").eq("id", users[r].id).single()).data!.role).toBe(r); }
    const a = await users.editor.db.from("articles").insert(art({ status: "published" })).select("id,status").single(); expect(a.data!.status).toBe("published");
    expect((await users.editor.db.from("api_keys").select("id")).data ?? []).toEqual([]);
    expect((await users.admin.db.from("api_keys").select("key_hash")).error).toBeTruthy();
  });
  it("una cuenta desactivada pierde el acceso", async () => { await root.from("profiles").update({ active: false }).eq("id", users.otro.id); expect((await users.otro.db.from("media").select("id")).data ?? []).toEqual([]); });
});

describe("API para n8n", () => {
  it("exige clave y alcance", async () => { expect((await call("GET", "/articles", undefined, "nsc_mala")).status).toBe(401); expect((await call("GET", "/articles", undefined, readKey)).status).toBe(200); expect((await call("POST", "/articles", { title: "No debería" }, readKey)).status).toBe(403); });
  it("crea, no duplica, publica con aviso firmado, edita y retira", async () => {
    const secret = "secreto-de-prueba"; await root.from("webhooks").insert({ name: run, url: `${MOCK}/gancho`, secret, events: ["article.published", "article.unpublished"] });
    const body = { title: `Desde la API ${run}`, body_html: "<p>Texto <script>x</script></p>", category: "colombia", tags: ["Prueba API"], external_id: `ext-${run}` };
    const c = await call("POST", "/articles", body); expect(c.status, JSON.stringify(c.json)).toBe(201); expect(c.json).toMatchObject({ status: "review", tags: ["Prueba API"] }); expect(c.json.body_html).not.toContain("script");
    expect((await call("POST", "/articles", body)).json).toMatchObject({ id: c.json.id, already_existed: true });
    expect((await page(`/noticia/${c.json.slug}`)).status).toBe(404);
    expect((await call("POST", `/articles/external:ext-${run}/publish`, {})).json.status).toBe("published");
    expect((await page(`/noticia/${c.json.slug}`)).html).toContain(body.title); expect((await page("/")).html).toContain(body.title);
    let hook; for (let i = 0; i < 20 && !hook; i++) { await new Promise((r) => setTimeout(r, 250)); hook = (await (await fetch(`${MOCK}/ganchos`)).json()).find((h: { body: string }) => h.body.includes(run)); }
    expect(hook).toBeTruthy(); expect(hook.headers["x-nsc-signature"]).toBe(`sha256=${createHmac("sha256", secret).update(`${hook.headers["x-nsc-timestamp"]}.${hook.body}`).digest("hex")}`); expect(JSON.parse(hook.body)).toMatchObject({ event: "article.published", article: { tags: ["Prueba API"] } });
    expect((await call("PATCH", `/articles/${c.json.id}`, { title: `Editada por API ${run}`, slug: `editada-${run}` })).status).toBe(200);
    const old = await fetch(`${SITE}/noticia/${c.json.slug}`, { redirect: "manual" }); expect(old.status).toBe(308); expect(old.headers.get("location")).toContain(`editada-${run}`);
    expect((await call("POST", `/articles/${c.json.id}/unpublish`, {})).json.status).toBe("draft"); expect((await page(`/noticia/editada-${run}`)).status).toBe(404);
  });
  it("programa y la tarea publica al cumplirse la hora", async () => {
    const at = new Date(Date.now() + 2500).toISOString();
    const c = await call("POST", "/articles", { title: `Programada ${run}`, body_html: "<p>Hola</p>", category: "colombia", status: "published", published_at: at }); expect(c.json.status).toBe("scheduled");
    expect((await page(`/noticia/${c.json.slug}`)).status).toBe(404); await new Promise((r) => setTimeout(r, 2800));
    expect((await fetch(`${SITE}/api/cron/tareas`, { method: "POST" })).status).toBe(401);
    expect((await fetch(`${SITE}/api/cron/tareas`, { method: "POST", headers: { Authorization: `Bearer ${env.CRON_SECRET}` } })).status).toBe(200);
    expect((await root.from("articles").select("status").eq("id", c.json.id).single()).data!.status).toBe("published"); expect((await page(`/noticia/${c.json.slug}`)).status).toBe(200);
  });
  it("sube imágenes con crédito obligatorio y las optimiza", async () => {
    const png = await sharp({ create: { width: 2400, height: 1500, channels: 3, background: "#a33" } }).png().toBuffer();
    const f = new FormData(); f.set("file", new File([new Uint8Array(png)], "foto.png", { type: "image/png" })); f.set("alt", "Imagen de prueba"); expect((await call("POST", "/media", f)).status).toBe(400);
    f.set("credit", "Prueba"); f.set("rights", "propia"); const m = await call("POST", "/media", f); expect(m.status, JSON.stringify(m.json)).toBe(201); expect(m.json).toMatchObject({ width: 2000 }); expect((await fetch(m.json.url)).headers.get("content-type")).toBe("image/webp");
    await root.from("media").delete().eq("id", m.json.id);
  });
  it("categorías: crea y elimina reasignando noticias", async () => {
    const c = await call("POST", "/categories", { name: `Cat ${run}` }); expect(c.status, JSON.stringify(c.json)).toBe(201);
    const a = await call("POST", "/articles", { title: `En categoría ${run}`, category: c.json.slug });
    expect((await call("DELETE", `/categories/${c.json.id}`)).status).toBeGreaterThanOrEqual(400);
    expect((await call("DELETE", `/categories/${c.json.id}?reassign_to=politica`)).status).toBe(200); expect((await call("GET", `/articles/${a.json.id}`)).json.category.slug).toBe("politica");
  });
});

describe("noticia desde un enlace (IA simulada)", () => {
  it("lee la fuente, crea borrador en revisión con alertas y detecta duplicados", async () => {
    const r = await call("POST", "/ingest", { url: `${MOCK}/noticia-${run}` }); expect(r.status, JSON.stringify(r.json)).toBe(201);
    expect(r.json.article).toMatchObject({ status: "review", origin: "api", department: "La Guajira", category: { slug: "colombia" } }); expect(r.json.article.sources[0].url).toContain("/noticia-");
    const w = r.json.warnings.map((x: { text: string }) => x.text).join(" "); expect(w).toContain("999"); expect(w).toContain("Pedro Inventado"); expect((await page(`/noticia/${r.json.article.slug}`)).status).toBe(404);
    expect((await call("POST", "/ingest", { url: `${MOCK}/noticia-${run}?utm_source=x` })).status).toBe(409);
  });
  it("respeta robots.txt, muros de pago y textos cortos", async () => {
    expect((await call("POST", "/ingest", { url: `${MOCK}/prohibido` })).json.error).toMatch(/robots/); expect((await call("POST", "/ingest", { url: `${MOCK}/muro` })).json.error).toMatch(/suscriptores/); expect((await call("POST", "/ingest", { text: "corto" })).status).toBe(400);
    expect((await call("POST", "/ingest", { url: "https://www.instagram.com/p/abc/" })).json.error).toMatch(/pégalo/);
  });
});

describe("sitio público", () => {
  it("SEO técnico", async () => {
    const t = `SEO ${run}`, c = await call("POST", "/articles", { title: t, subtitle: "Resumen", body_html: "<p>Texto</p>", category: "economia", status: "published" });
    const h = (await page(`/noticia/${c.json.slug}`)).html; for (const s of ['"NewsArticle"', '"BreadcrumbList"', 'rel="canonical"', 'property="og:image"', 'name="twitter:card"']) expect(h).toContain(s);
    expect((await page("/news-sitemap.xml")).html).toContain(c.json.slug); expect((await page("/rss.xml")).html).toContain(c.json.slug); expect((await page("/sitemap.xml")).status).toBe(200); expect((await page("/robots.txt")).html).toMatch(/Disallow: \/admin/); expect((await page("/")).html).toContain("Organization");
    for (const p of ["/news-sitemap.xml", "/rss.xml"]) expect((await page(p)).html).not.toContain("demo-");
    expect((await page("/no-existe")).status).toBe(404);
  });
  it("todas las secciones y páginas responden", async () => { const p = [...(await root.from("categories").select("slug")).data!, ...(await root.from("pages").select("slug")).data!]; for (const x of p) expect((await page(`/${x.slug}`)).status, x.slug).toBe(200); expect((await page("/buscar?q=region")).html).toContain("Regiones agrupa"); expect((await page("/regiones/la-guajira")).status).toBe(200); });
  it("la pauta aparece solo con campaña vigente y cuenta clics", async () => {
    const day = 864e5, refresh = () => fetch(`${SITE}/api/cron/tareas`, { method: "POST", headers: { Authorization: `Bearer ${env.CRON_SECRET}` } });
    const { data: ad } = await root.from("ads").insert({ name: `Campaña ${run}`, placement: "top", image_url: "https://ejemplo.test/a.png", image_width: 970, image_height: 90, link_url: "https://ejemplo.test/destino", ends_at: new Date(Date.now() + day).toISOString() }).select("id").single();
    try {
      await refresh(); expect((await page("/")).html).toContain(`/api/pauta/${ad!.id}`);
      const c = await fetch(`${SITE}/api/pauta/${ad!.id}`, { redirect: "manual", headers: { "User-Agent": "Mozilla/5.0 Chrome/140" } }); expect(c.headers.get("location")).toContain("ejemplo.test/destino");
      await root.from("ads").update({ starts_at: new Date(Date.now() - 2 * day).toISOString(), ends_at: new Date(Date.now() - day).toISOString() }).eq("id", ad!.id); await refresh(); expect((await page("/")).html).not.toContain(ad!.id);
    } finally { await root.from("ads").delete().eq("id", ad!.id); await refresh(); }
  });
  it("cuenta visitas una vez por persona y hora", async () => {
    const id = (await root.from("articles").select("id").ilike("title", `SEO ${run}`).single()).data!.id;
    for (let i = 0; i < 3; i++) await fetch(`${SITE}/api/vistas`, { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0 Chrome/140", Origin: SITE }, body: JSON.stringify({ id }) });
    await new Promise((r) => setTimeout(r, 500)); expect((await root.from("articles").select("view_count").eq("id", id).single()).data!.view_count).toBe(1);
  });
  it("el panel exige sesión", async () => { const r = await fetch(`${SITE}/admin/noticias`, { redirect: "manual" }); expect([302, 307]).toContain(r.status); expect(r.headers.get("location")).toContain("/admin/entrar"); });
});
