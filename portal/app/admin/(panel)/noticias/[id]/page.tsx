import { notFound } from "next/navigation";
import { ArticleEditor, type Form } from "@/components/admin/ArticleEditor";
import type { AiMeta } from "@/components/admin/AiReview";
import { can, requirePage } from "@/lib/server/auth";
import { check } from "@/lib/server/result";
import { userDb } from "@/lib/supabase/server";
import type { Status } from "@/lib/types";
export const metadata = { title: "Editar noticia" };
export default async function EditArticle({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePage(), { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await userDb();
  const [row, cats, tags, revs] = await Promise.all([
    db.from("articles").select("*,article_tags(tag:tags(name))").eq("id", id).maybeSingle(), db.from("categories").select("id,name").order("position"), db.from("tags").select("name").order("name").limit(500),
    db.from("article_revisions").select("id,action,created_at,title:snapshot->>title,editor:profiles(full_name)").eq("article_id", id).order("id", { ascending: false }).limit(30)]);
  const a = check(row); if (!a) notFound();
  const s = (v: string | null) => v ?? "";
  const form: Form = { title: a.title, slug: a.slug, subtitle: a.subtitle, body_html: a.body_html, category_id: a.category_id, byline: a.byline, cover_media_id: a.cover_media_id, cover_alt: a.cover_alt, cover_credit: a.cover_credit, gallery: a.gallery, video_url: s(a.video_url), video_vertical: a.video_vertical, sources: a.sources, corrections: a.corrections, department: s(a.department), city: s(a.city), is_breaking: a.is_breaking, breaking_until: a.breaking_until, is_sponsored: a.is_sponsored, sponsor_name: s(a.sponsor_name), seo_title: s(a.seo_title), seo_description: s(a.seo_description), tags: a.article_tags.map((t: { tag: { name: string } }) => t.tag?.name).filter(Boolean) };
  return <ArticleEditor key={a.id} initial={form} meta={{ id: a.id, status: a.status as Status, updated_at: a.updated_at, published_at: a.published_at, slug: a.slug, trashed: Boolean(a.deleted_at), is_demo: a.is_demo }} cover={a.cover_url ? { url: a.cover_url } : null}
    categories={cats.data ?? []} tags={(tags.data ?? []).map((t) => t.name)} editor={can(me, "editor")} ai={a.origin === "ia" || a.ai_meta ? (a.ai_meta as AiMeta | null) : null}
    revisions={((revs.data ?? []) as unknown as { id: number; action: string; created_at: string; title: string; editor: { full_name: string } | null }[]).map((r) => ({ id: r.id, action: r.action, created_at: r.created_at, title: r.title, who: r.editor?.full_name ?? "Integración o sistema" }))} />;
}
