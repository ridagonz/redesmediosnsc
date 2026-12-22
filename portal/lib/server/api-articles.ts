import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { absolute } from "@/lib/env";
import { isUuid } from "@/lib/http";
import type { Tag } from "@/lib/types";
import { UserError } from "./auth";
import { check } from "./result";

export const API_COLS = "id,external_id,slug,title,subtitle,body_html,status,byline,cover_media_id,cover_url,cover_alt,cover_credit,video_url,video_vertical,gallery,sources,corrections,department,city,is_breaking,breaking_until,is_sponsored,sponsor_name,is_demo,seo_title,seo_description,published_at,content_updated_at,created_at,updated_at,deleted_at,view_count,origin,ai_meta,category:categories(id,slug,name),article_tags(tag:tags(name))";
export function present(row: unknown) {
  const { article_tags, ai_meta, ...a } = row as Record<string, unknown> & { slug: string; article_tags: { tag: Tag }[]; ai_meta: { warnings?: unknown; doubts?: unknown; facts?: unknown } | null };
  return { ...a, tags: article_tags.map((t) => t.tag.name), url: absolute(`/noticia/${a.slug}`), review: ai_meta ? { warnings: ai_meta.warnings ?? [], doubts: ai_meta.doubts ?? [], facts: ai_meta.facts ?? [] } : null };
}
/** Acepta el id interno o "external:<external_id>" para que n8n no tenga que guardar nuestro id. */
export async function findId(db: SupabaseClient, ref: string): Promise<string> {
  const ext = decodeURIComponent(ref).match(/^external:(.+)$/)?.[1];
  if (!ext && !isUuid(ref)) throw new UserError("Identificador no válido.", 400);
  const row = check(await db.from("articles").select("id").eq(ext ? "external_id" : "id", ext ?? ref).maybeSingle());
  if (!row) throw new UserError("La noticia no existe.", 404);
  return row.id;
}
export async function loadOne(db: SupabaseClient, id: string) { return present(check(await db.from("articles").select(API_COLS).eq("id", id).single())); }

/** category admite slug o id. */
export async function withCategory(db: SupabaseClient, body: Record<string, unknown>) {
  const { category, status: _s, at: _a, ...rest } = body;
  if (category === undefined) return rest;
  if (category === null) return { ...rest, category_id: null };
  const c = check(await db.from("categories").select("id").eq(isUuid(category) ? "id" : "slug", String(category)).maybeSingle());
  if (!c) throw new UserError(`La categoría "${category}" no existe. Consulta GET /api/v1/categories.`);
  return { ...rest, category_id: c.id };
}
