import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { cleanBody } from "@/lib/html";
import { articleSlug, slugify } from "@/lib/slug";
import { DEPARTMENTS } from "@/lib/departments";
import { parseEmbed } from "@/lib/embeds";
import { SUPABASE_URL } from "@/lib/env";
import { UserError } from "./auth";
import { check } from "./result";

const httpUrl = z.url({ protocol: /^https?$/ }).max(2000);
const text = (max: number) => z.string().trim().max(max);
const date = z.iso.datetime({ offset: true });

/** Un mismo contrato para el panel y la API: todo opcional para poder actualizar por partes. */
export const ArticleInput = z.object({
  title: text(220).min(4, "El titular debe tener al menos 4 caracteres."),
  slug: text(120).transform(slugify),
  subtitle: text(500), body_html: z.string().max(300_000),
  category_id: z.uuid().nullable(), byline: text(160).min(2),
  cover_media_id: z.uuid().nullable(), cover_alt: text(300), cover_credit: text(200),
  gallery: z.array(z.object({ url: httpUrl, alt: text(300), credit: text(200), width: z.int().positive(), height: z.int().positive() })).max(30),
  video_url: z.union([z.literal(""), httpUrl]).nullable(), video_vertical: z.boolean(),
  sources: z.array(z.object({ title: text(300), url: z.union([z.literal(""), httpUrl]) })).max(30),
  corrections: z.array(z.object({ date: z.iso.date(), text: text(1000).min(5) })).max(30),
  department: z.union([z.literal(""), z.enum(DEPARTMENTS as [string, ...string[]])]).nullable(), city: text(80).nullable(),
  is_breaking: z.boolean(), breaking_until: date.nullable(),
  is_sponsored: z.boolean(), sponsor_name: text(120).nullable(),
  seo_title: text(120).nullable(), seo_description: text(320).nullable(),
  published_at: date.nullable(),
  tags: z.array(text(60).min(2)).max(15),
  external_id: text(200).nullable(),
}).partial();
export type ArticleInput = z.infer<typeof ArticleInput>;

export function parseInput(raw: unknown): ArticleInput {
  const p = ArticleInput.safeParse(raw);
  if (!p.success) throw new UserError(`Revisa el campo ${p.error.issues[0].path.join(" > ") || "enviado"}: ${p.error.issues[0].message}`);
  return p.data;
}

export async function freeSlug(db: SupabaseClient, wanted: string, id?: string) {
  const base = wanted.slice(0, 110);
  for (let i = 1; i < 60; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const [a, old] = await Promise.all([
      db.from("articles").select("id").eq("slug", slug).maybeSingle(), db.from("article_slugs").select("article_id").eq("slug", slug).maybeSingle()]);
    if ((!a.data || a.data.id === id) && (!old.data || old.data.article_id === id)) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** Convierte la entrada en columnas: limpia HTML, copia datos de la foto y valida el video. */
async function toRow(db: SupabaseClient, input: ArticleInput) {
  const { tags: _t, slug: _s, ...rest } = input;
  const row: Record<string, unknown> = { ...rest };
  if (input.body_html !== undefined) row.body_html = cleanBody(input.body_html);
  for (const k of ["department", "city", "video_url", "sponsor_name", "seo_title", "seo_description"] as const) if (row[k] === "") row[k] = null;
  if (row.video_url && !parseEmbed(String(row.video_url)))
    throw new UserError("El video debe ser un archivo del portal o un enlace directo a un video de YouTube, TikTok, Instagram o Facebook.");
  if (input.gallery?.some((g) => !g.url.startsWith(`${SUPABASE_URL}/storage/v1/object/public/media/`)))
    throw new UserError("Las fotos de la galería deben subirse primero a Multimedia.");
  if (input.cover_media_id !== undefined) {
    const m = input.cover_media_id ? check(await db.from("media").select("url,og_url,width,height,alt,credit").eq("id", input.cover_media_id).eq("kind", "image").maybeSingle()) : null;
    if (input.cover_media_id && !m) throw new UserError("La imagen de portada no existe en Multimedia.");
    Object.assign(row, { cover_url: m?.url ?? null, cover_og_url: m?.og_url ?? null, cover_width: m?.width ?? null, cover_height: m?.height ?? null,
      cover_alt: input.cover_alt || m?.alt || "", cover_credit: input.cover_credit || m?.credit || "" });
  }
  return row;
}

export async function setTags(db: SupabaseClient, articleId: string, names: string[]) {
  const wanted = [...new Map(names.map((n) => [slugify(n), n.trim()])).entries()].filter(([s]) => s);
  if (wanted.length) check(await db.from("tags").upsert(wanted.map(([slug, name]) => ({ slug, name })), { onConflict: "slug", ignoreDuplicates: true }));
  const rows = wanted.length ? check(await db.from("tags").select("id").in("slug", wanted.map(([s]) => s))) ?? [] : [];
  check(await db.from("article_tags").delete().eq("article_id", articleId));
  if (rows.length) check(await db.from("article_tags").insert(rows.map((t) => ({ article_id: articleId, tag_id: t.id }))));
}

type Extra = Partial<{ author_id: string; origin: "manual" | "ia" | "api"; ai_meta: unknown; source_url_key: string | null; is_demo: boolean }>;
export type Saved = { id: string; slug: string; status: string; updated_at: string; published_at: string | null; title: string };
const RET = "id,slug,status,updated_at,published_at,title";

export async function createArticle(db: SupabaseClient, input: ArticleInput, status: "draft" | "review", extra: Extra = {}): Promise<Saved> {
  if (!input.title) throw new UserError("Escribe un titular.");
  const row = await toRow(db, input);
  const slug = await freeSlug(db, input.slug || articleSlug(input.title));
  const saved = check(await db.from("articles").insert({ ...row, ...extra, slug, status }).select(RET).single()) as Saved;
  if (input.tags) await setTags(db, saved.id, input.tags);
  return saved;
}

export async function updateArticle(db: SupabaseClient, id: string, input: ArticleInput, expect?: string): Promise<Saved> {
  const row = await toRow(db, input);
  if (input.slug) row.slug = input.slug;
  let q = db.from("articles").update(row).eq("id", id);
  if (expect) q = q.eq("updated_at", expect);
  const saved = check(await q.select(RET).maybeSingle()) as Saved | null;
  if (!saved) {
    const { data } = await db.from("articles").select("updated_at").eq("id", id).maybeSingle();
    if (!data) throw new UserError("La noticia no existe o no tienes acceso.", 404);
    if (expect && data.updated_at !== expect) throw new UserError("Otra persona guardó cambios en esta noticia mientras la editabas. Recarga la página para ver la versión actual.", 409);
    throw new UserError("Tu rol no permite editar esta noticia en su estado actual.", 403);
  }
  if (input.tags) await setTags(db, id, input.tags);
  return saved;
}

export type Transition = "draft" | "review" | "publish" | "archive" | "trash" | "restore";
/** Cambios de estado. La base decide entre "publicada" y "programada" según la fecha. */
export async function transition(db: SupabaseClient, id: string, to: Transition, at?: string | null): Promise<Saved> {
  const now = new Date().toISOString();
  const cur = check(await db.from("articles").select("status,published_at,category_id,title,body_html,video_url").eq("id", id).maybeSingle());
  if (!cur) throw new UserError("La noticia no existe o no tienes acceso.", 404);
  let patch: Record<string, unknown>;
  if (to === "publish") {
    if (!cur.category_id) throw new UserError("Elige una categoría antes de publicar.");
    if (!cur.body_html && !cur.video_url) throw new UserError("La noticia no tiene texto ni video. Agrega contenido antes de publicar.");
    const wasLive = cur.published_at && new Date(cur.published_at) <= new Date();
    // Conserva la fecha original al republicar; "publicar ya" reemplaza una fecha futura
    patch = { status: "published", deleted_at: null, published_at: at ?? (wasLive ? cur.published_at : now) };
  } else if (to === "trash") patch = { deleted_at: now };
  else if (to === "restore") patch = { deleted_at: null, status: "draft" };
  else patch = { status: to === "archive" ? "archived" : to };
  const saved = check(await db.from("articles").update(patch).eq("id", id).select(RET).maybeSingle()) as Saved | null;
  if (!saved) throw new UserError("Tu rol no permite esta acción.", 403);
  if (to === "trash" || to === "archive" || to === "draft") await db.from("carousel_items").delete().eq("article_id", id);
  return saved;
}
