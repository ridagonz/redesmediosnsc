import { describe, expect, it } from "vitest";
import { articleSlug, slugify } from "@/lib/slug";
import { parseEmbed } from "@/lib/embeds";
import { bodyParts, cleanBody, jsonLd } from "@/lib/html";
import { fmtDateTime, fromLocalInput, toLocalInput } from "@/lib/format";
import { parseArticle, robotsAllows, urlKey } from "@/lib/import/extract";
import { verifyDraft } from "@/lib/import/verify";
import { checkUrl, isPublicIp } from "@/lib/server/safe-fetch";

describe("direcciones", () => {
  it("quita tildes y signos", () => expect(slugify("¿Qué pasó en Ñemby? ¡Última hora!")).toBe("que-paso-en-nemby-ultima-hora"));
  it("no corta palabras", () => { const s = articleSlug("Palabra ".repeat(30)); expect(s.length).toBeLessThanOrEqual(80); expect(s).toMatch(/palabra$/); });
});
describe("fechas de Colombia", () => {
  it("convierte ida y vuelta sin depender de la zona del equipo", () => { expect(fromLocalInput("2026-12-22T21:30")).toBe("2026-12-23T02:30:00.000Z"); expect(toLocalInput("2026-12-23T02:30:00Z")).toBe("2026-12-22T21:30"); });
  it("muestra la fecha local", () => expect(fmtDateTime("2026-12-23T02:30:00Z")).toMatch(/^22 de diciembre de 2026, 9:30/));
});
describe("videos", () => {
  it.each([["https://youtu.be/dQw4w9WgXcQ", "youtube", false], ["https://www.youtube.com/shorts/dQw4w9WgXcQ", "youtube", true], ["https://www.tiktok.com/@a/video/7123456789012345678", "tiktok", true], ["https://www.instagram.com/reel/Cabc123/", "instagram", true], ["https://www.facebook.com/watch/?v=123", "facebook", false]])("%s", (u, p, v) => { const e = parseEmbed(u); expect(e?.provider).toBe(p); expect(e?.vertical).toBe(v); });
  it.each(["javascript:alert(1)", "https://www.instagram.com/noticiassincuentos/", "https://evil.com/youtube.com/watch?v=dQw4w9WgXcQ", "no es un enlace"])("rechaza %s", (u) => expect(parseEmbed(u)).toBeNull());
});
describe("texto de la noticia", () => {
  it("elimina código activo", () => { const h = cleanBody('<p onclick="x()">Hola<script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:x">e</a></p><iframe src="https://evil.com"></iframe>'); expect(h).not.toMatch(/script|onclick|onerror|javascript|iframe/); expect(h).toContain("Hola"); });
  it("conserva formato, fotos y videos", () => { const h = cleanBody('<h2>T</h2><p><strong>a</strong></p><figure data-embed="https://youtu.be/dQw4w9WgXcQ"><figcaption>v</figcaption></figure>'); expect(h).toContain("<h2>T</h2>"); expect(bodyParts(h).some((p) => "embed" in p)).toBe(true); });
  it("JSON-LD no puede cerrar la etiqueta script", () => expect(jsonLd({ a: "</script><b>" })).not.toContain("</script>"));
});
describe("importador", () => {
  it("reconoce el mismo enlace con parámetros de campaña", () => expect(urlKey("https://www.medio.com/nota/?utm_source=x&fbclid=1")).toBe(urlKey("https://m.medio.com/nota")));
  it("no confunde notas distintas", () => expect(urlKey("https://a.com/?referencia=1")).not.toBe(urlKey("https://a.com/?referencia=2")));
  it("extrae el texto y los datos de una página real", () => {
    const p = parseArticle(`<!doctype html><html><head><meta property="og:title" content="Titular"><meta property="og:site_name" content="Medio"><meta property="article:published_time" content="2026-12-20T10:00:00-05:00"></head><body><nav>Menú</nav><article>${"<p>Un párrafo con información suficiente para que la página se reconozca como un artículo, con comas, datos y contexto.</p>".repeat(6)}</article></body></html>`, "https://medio.com/a");
    expect(p).toMatchObject({ title: "Titular", source: "Medio", published_at: "2026-12-20T15:00:00.000Z" }); expect(p.text).toContain("información suficiente"); expect(p.text).toContain("\n\n");
  });
  it("respeta robots.txt", () => { const t = "User-agent: *\nDisallow: /priv\nAllow: /priv/ok\n\nUser-agent: noticiassincuentosbot\nDisallow: /todo"; expect(robotsAllows(t, "/priv", "otro")).toBe(false); expect(robotsAllows(t, "/priv/ok", "otro")).toBe(true); expect(robotsAllows(t, "/todo/x")).toBe(false); expect(robotsAllows("User-agent: *\nDisallow:", "/a")).toBe(true); });
  it("detecta citas, cifras y nombres inventados, y copia textual", () => {
    const src = "La alcaldesa Ana Pérez anunció que 40 familias recibirán ayuda este viernes en el coliseo del barrio central de la ciudad";
    const w = verifyDraft({ title: "Ayuda para familias", subtitle: "", body_html: "<p>Según Juan Gómez, 90 familias la recibirán. “esto nunca lo dijo nadie en la fuente”.</p><p>anunció que 40 familias recibirán ayuda este viernes en el coliseo del barrio central de la ciudad</p>" }, src).map((x) => x.text).join("\n");
    expect(w).toMatch(/Cita que no aparece/); expect(w).toMatch(/90/); expect(w).toMatch(/Juan Gómez/); expect(w).toMatch(/Frases casi iguales/);
    expect(verifyDraft({ title: "Ayuda en camino", subtitle: "", body_html: "<p>Unas 40 familias tendrán apoyo, informó Ana Pérez.</p>" }, src)).toEqual([]);
  });
});
describe("protección de red", () => {
  it.each(["127.0.0.1", "10.0.0.1", "169.254.169.254", "192.168.1.1", "::1", "::ffff:127.0.0.1", "fd00::1", "0.0.0.0"])("bloquea %s", (ip) => expect(isPublicIp(ip)).toBe(false));
  it("permite públicas", () => expect(isPublicIp("8.8.8.8")).toBe(true));
  it.each(["file:///etc/passwd", "http://u:p@a.com", "http://127.0.0.1/", "http://2130706433/", "http://[::1]/", "https://a.com:8080/"])("rechaza %s", (u) => expect(() => checkUrl(u)).toThrow());
});
