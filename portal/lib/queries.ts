import "server-only";
import { cache } from "react";
import { publicDb } from "./supabase/public";
import type { Ad, Article, Card, Category, HomeBlock, Site, Social, Tag, Tracking } from "./types";

export const CARD =
  "id,slug,title,subtitle,published_at,cover_url,cover_alt,cover_width,cover_height,video_url,video_vertical,department,city,is_sponsored,sponsor_name,is_demo,is_breaking,category:categories(name,slug)";
export const FULL = `${CARD},body_html,byline,cover_og_url,cover_credit,gallery,sources,corrections,seo_title,seo_description,content_updated_at,article_tags(tag:tags(id,name,slug))`;

/** Si la base falla lanzamos: Next conserva la última versión buena de la página en vez de publicar un vacío. */
function must<T>(r: { data: unknown; error: { message: string } | null }): T {
  if (r.error) throw new Error(`Base de datos: ${r.error.message}`);
  return r.data as T;
}
export const toArticle = (row: unknown): Article => {
  const { article_tags, ...a } = row as Article & { article_tags: { tag: Tag }[] };
  return { ...a, tags: (article_tags ?? []).map((t) => t.tag).filter(Boolean) };
};

export const getCategories = cache(async () =>
  must<Category[]>(await publicDb().from("categories").select("id,name,slug,description,kind,position,show_in_menu").order("position").order("name")));

export const getSettings = cache(async () => {
  const rows = must<{ key: string; value: unknown }[]>(await publicDb().from("settings").select("key,value").eq("is_public", true));
  const get = (k: string) => (rows.find((r) => r.key === k)?.value ?? {}) as object;
  return {
    site: { name: "Noticias Sin Cuentos", description: "", contact_email: "", address: "", ticker_enabled: true, ...get("site") } as Site,
    social: { facebook: "", instagram: "", tiktok: "", whatsapp: "", x: "", youtube: "", ...get("social") } as Social,
    tracking: { ga4: "", gtm: "", search_console: "", adsense_client: "", ...get("tracking") } as Tracking,
  };
});

export const getPagesNav = cache(async () =>
  must<{ slug: string; title: string }[]>(await publicDb().from("pages").select("slug,title").order("position")));

export const getAds = cache(async () =>
  must<Ad[]>(await publicDb().from("ads").select("id,placement,kind,name,image_url,image_width,image_height,mobile_image_url,adsense_slot").order("starts_at", { ascending: false })));

export type CardFilter = {
  limit?: number; offset?: number; exclude?: string[]; categoryId?: string; department?: string; tagId?: string;
  regions?: boolean; video?: boolean; vertical?: boolean; since?: string;
};
export async function getCards(o: CardFilter = {}): Promise<{ items: Card[]; total: number }> {
  const { limit = 10, offset = 0 } = o;
  let q = publicDb().from("articles").select(o.tagId ? `${CARD},article_tags!inner(tag_id)` : CARD, { count: "exact" });
  if (o.categoryId) q = q.eq("category_id", o.categoryId);
  if (o.department) q = q.eq("department", o.department);
  if (o.regions) q = q.not("department", "is", null);
  if (o.video) q = q.not("video_url", "is", null);
  if (o.vertical) q = q.eq("video_vertical", true);
  if (o.tagId) q = q.eq("article_tags.tag_id", o.tagId);
  if (o.since) q = q.gt("published_at", o.since);
  if (o.exclude?.length) q = q.not("id", "in", `(${o.exclude.join(",")})`);
  const r = await q.order("published_at", { ascending: false }).order("id").range(offset, offset + limit - 1);
  if (r.error?.code === "PGRST103") return { items: [], total: 0 }; // página más allá del final
  return { items: must<Card[]>(r), total: r.count ?? 0 };
}

async function cardsByIds(ids: string[]): Promise<Card[]> {
  if (!ids.length) return [];
  const rows = must<Card[]>(await publicDb().from("articles").select(CARD).in("id", ids));
  return ids.map((id) => rows.find((r) => r.id === id)).filter((x): x is Card => Boolean(x));
}

/** Cinco noticias: primero las elegidas en el panel y luego las más recientes, sin repetir. */
export async function getCarousel(): Promise<Card[]> {
  const picks = must<{ article_id: string }[]>(await publicDb().from("carousel_items").select("article_id").order("position"));
  const chosen = await cardsByIds(picks.map((p) => p.article_id));
  if (chosen.length >= 5) return chosen.slice(0, 5);
  const { items } = await getCards({ limit: 5 - chosen.length, exclude: chosen.map((c) => c.id) });
  return [...chosen, ...items];
}

export async function getMostRead(): Promise<Card[]> {
  const rows = must<{ id: string }[]>(await publicDb().rpc("most_read", { lim: 5 }));
  return cardsByIds(rows.map((r) => r.id));
}

export const getBreaking = cache(async () => {
  const rows = must<(Card & { breaking_until: string | null })[]>(
    await publicDb().from("articles").select(`${CARD},breaking_until`).eq("is_breaking", true).order("published_at", { ascending: false }).limit(10));
  return rows.filter((r) => !r.breaking_until || new Date(r.breaking_until) > new Date());
});

export const getHomeBlocks = async () =>
  must<HomeBlock[]>(await publicDb().from("home_blocks").select("*").eq("enabled", true).order("position"));

export const getArticle = cache(async (slug: string): Promise<Article | null> => {
  const row = must<unknown>(await publicDb().from("articles").select(FULL).eq("slug", slug).maybeSingle());
  return row ? toArticle(row) : null;
});
export async function getCurrentSlug(oldSlug: string): Promise<string | null> {
  const row = must<{ article: { slug: string } | null } | null>(
    await publicDb().from("article_slugs").select("article:articles(slug)").eq("slug", oldSlug).maybeSingle());
  return row?.article?.slug ?? null;
}

/** Relacionadas: comparten etiqueta; se completa con la misma categoría. */
export async function getRelated(a: Article, limit = 4): Promise<Card[]> {
  let ids: string[] = [];
  if (a.tags.length) {
    const rows = must<{ article_id: string }[]>(
      await publicDb().from("article_tags").select("article_id").in("tag_id", a.tags.map((t) => t.id)).neq("article_id", a.id).limit(200));
    const n = new Map<string, number>();
    rows.forEach((r) => n.set(r.article_id, (n.get(r.article_id) ?? 0) + 1));
    ids = [...n].sort((x, y) => y[1] - x[1]).slice(0, limit).map(([id]) => id);
  }
  const byTag = await cardsByIds(ids);
  if (byTag.length >= limit) return byTag;
  const cat = (await getCategories()).find((c) => c.slug === a.category?.slug);
  const { items } = await getCards({ limit: limit - byTag.length, categoryId: cat?.id, exclude: [a.id, ...byTag.map((x) => x.id)] });
  return [...byTag, ...items];
}

export async function searchCards(q: string, page: number, size = 12) {
  const rows = must<{ id: string; total: number }[]>(await publicDb().rpc("search_articles", { q, lim: size, off: (page - 1) * size }));
  return { items: await cardsByIds(rows.map((r) => r.id)), total: Number(rows[0]?.total ?? 0) };
}
export const getTag = cache(async (slug: string) =>
  must<Tag | null>(await publicDb().from("tags").select("id,name,slug").eq("slug", slug).maybeSingle()));
export type PageRow = { slug: string; title: string; body_html: string; meta_description: string | null; form_kind: "contacto" | "pauta" | "noticia" | null; updated_at: string };
export const getPage = cache(async (slug: string) =>
  must<PageRow | null>(await publicDb().from("pages").select("*").eq("slug", slug).maybeSingle()));
export const getTeam = async () =>
  must<{ id: string; full_name: string; position: string | null; bio: string | null }[]>(
    await publicDb().from("profiles").select("id,full_name,position,bio").eq("show_public", true).order("full_name"));

/** Recorre todas las noticias indexables (sin demostración) para sitemaps. */
export async function getIndexable(from?: string, to?: string) {
  const out: { slug: string; title: string; published_at: string; content_updated_at: string | null; cover_url: string | null }[] = [];
  for (let i = 0; ; i += 1000) {
    let q = publicDb().from("articles").select("slug,title,published_at,content_updated_at,cover_url").eq("is_demo", false);
    if (from) q = q.gte("published_at", from);
    if (to) q = q.lt("published_at", to);
    const rows = must<typeof out>(await q.order("published_at", { ascending: false }).order("slug").range(i, i + 999));
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}
