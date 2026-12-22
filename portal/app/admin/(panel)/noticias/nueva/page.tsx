import { ArticleEditor, type Form } from "@/components/admin/ArticleEditor";
import { can, requirePage } from "@/lib/server/auth";
import { userDb } from "@/lib/supabase/server";
export const metadata = { title: "Escribir noticia" };
export default async function NewArticle() {
  const me = await requirePage(), db = await userDb();
  const [cats, tags] = await Promise.all([db.from("categories").select("id,name").order("position"), db.from("tags").select("name").order("name").limit(500)]);
  const empty: Form = { title: "", slug: "", subtitle: "", body_html: "", category_id: null, byline: "Equipo Editorial Noticias Sin Cuentos", cover_media_id: null, cover_alt: "", cover_credit: "", gallery: [], video_url: "", video_vertical: false, sources: [], corrections: [], department: "", city: "", is_breaking: false, breaking_until: null, is_sponsored: false, sponsor_name: "", seo_title: "", seo_description: "", tags: [] };
  return <ArticleEditor initial={empty} meta={null} cover={null} categories={cats.data ?? []} tags={(tags.data ?? []).map((t) => t.name)} editor={can(me, "editor")} ai={null} revisions={[]} />;
}
