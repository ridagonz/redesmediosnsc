import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEPARTMENTS } from "@/lib/departments";
import { escapeHtml } from "@/lib/html";
import { articleSlug, slugify } from "@/lib/slug";
import { truncate } from "@/lib/format";
import { UserError } from "@/lib/server/auth";
import { createArticle, type Saved } from "@/lib/server/articles";
import { check } from "@/lib/server/result";
import { extractUrl, urlKey, type Extracted } from "./extract";
import { writeDraft } from "./ai";
import { verifyDraft, type Warning } from "./verify";

export type ImportInput = { url?: string; text?: string; source_name?: string; note?: string; force?: boolean };
export type Duplicate = { id: string; title: string; slug: string; status: string };
export type ImportResult = { status: "created"; article: Saved; warnings: Warning[]; similar: Duplicate[] } | { status: "duplicate"; similar: Duplicate[]; reason: string };

/** Enlace o texto -> extracción -> duplicados -> IA -> verificación -> borrador en revisión. Nunca publica. */
export async function importNews(db: SupabaseClient, input: ImportInput, by: { userId?: string; origin: "ia" | "api" }): Promise<ImportResult> {
  const url = input.url?.trim() || "", text = input.text?.trim() || "";
  if (!url && !text) throw new UserError("Pega un enlace o el texto de la noticia.");
  if (text && text.length < 150) throw new UserError("El texto es muy corto. Pega al menos un par de párrafos.");
  if (text.length > 40_000) throw new UserError("El texto supera los 40.000 caracteres. Pega solo la noticia.");
  let key: string | null = null;
  if (url) { try { key = urlKey(url); } catch { throw new UserError("El enlace no es válido. Copia la dirección completa, con https://"); } }

  if (key && !input.force) {
    const same = check(await db.from("articles").select("id,title,slug,status").eq("source_url_key", key).is("deleted_at", null).limit(5)) as Duplicate[];
    if (same.length) return { status: "duplicate", similar: same, reason: "Este enlace ya se importó." };
  }
  const src: Extracted = text
    ? { url, text, title: "", source: input.source_name?.trim() || (url ? new URL(url).hostname.replace(/^www\./, "") : "Texto entregado por la redacción"), author: null, published_at: null, kind: "texto", image: null }
    : await extractUrl(url);

  const similarTo = async (title: string) => title.length < 12 ? [] : ((check(await db.rpc("similar_articles", { p_title: title, p_exclude: null })) ?? []) as Duplicate[]);
  if (!input.force) {
    const s = await similarTo(src.title);
    if (s.length) return { status: "duplicate", similar: s, reason: "Ya hay noticias con un titular muy parecido al de la fuente." };
  }

  const cats = check(await db.from("categories").select("id,slug,name,kind").order("position")) as { id: string; slug: string; name: string; kind: string }[];
  const { draft: d, model } = await writeDraft(src, cats.filter((c) => c.kind !== "video"), input.note?.slice(0, 500));

  const body_html = d.cuerpo.map((b) => b.tipo === "subtitulo" ? `<h2>${escapeHtml(b.texto)}</h2>` : b.tipo === "cita" ? `<blockquote><p>${escapeHtml(b.texto)}</p></blockquote>` : `<p>${escapeHtml(b.texto)}</p>`).join("");
  const warnings = verifyDraft({ title: d.titular, subtitle: d.entradilla, body_html }, `${src.title}\n${src.text}\n${src.source}\n${src.author ?? ""}\n${src.published_at ?? ""}`);
  const similar = await similarTo(d.titular);
  const department = DEPARTMENTS.find((x) => slugify(x) === slugify(d.departamento)) ?? (/^bogota/.test(slugify(d.departamento || d.ciudad)) ? "Bogotá D.C." : null);

  const article = await createArticle(db, {
    title: truncate(d.titular.trim(), 200), subtitle: truncate(d.entradilla.trim(), 480), body_html, slug: articleSlug(d.titular),
    category_id: cats.find((c) => c.slug === d.categoria)?.id ?? null, department, city: d.ciudad ? truncate(d.ciudad, 80) : null,
    tags: d.etiquetas.map((t) => t.trim()).filter((t) => t.length >= 2 && t.length <= 60).slice(0, 8),
    seo_title: truncate(d.titulo_seo, 110), seo_description: truncate(d.descripcion_seo, 300),
    sources: [{ title: truncate([src.source, src.title].filter(Boolean).join(": "), 290), url: src.url }],
  }, "review", {
    ...(by.userId ? { author_id: by.userId } : {}), origin: by.origin, source_url_key: key,
    ai_meta: { model, created_at: new Date().toISOString(), source: { name: src.source, url: src.url, title: src.title, author: src.author, published_at: src.published_at, kind: src.kind, text: src.text.slice(0, 20_000) },
      facts: d.hechos, doubts: d.dudas, warnings, similar, image_query: d.busqueda_imagen },
  });
  return { status: "created", article, warnings, similar };
}
