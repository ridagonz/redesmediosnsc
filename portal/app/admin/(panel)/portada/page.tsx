import { HomeManager, type Pick } from "@/components/admin/HomeManager";
import { PageTitle } from "@/components/admin/PageTitle";
import { requirePage } from "@/lib/server/auth";
import { check } from "@/lib/server/result";
import { userDb } from "@/lib/supabase/server";
import type { HomeBlock } from "@/lib/types";
export const metadata = { title: "Portada" };
export default async function HomeAdmin() {
  const me = await requirePage("editor"), db = await userDb();
  const cols = "id,title,status,published_at,cover_url,category:categories(name)";
  const [car, brk, blocks, cats] = await Promise.all([
    db.from("carousel_items").select(`position,article:articles(${cols})`).order("position"),
    db.from("articles").select(`${cols},breaking_until`).eq("is_breaking", true).is("deleted_at", null).in("status", ["published", "scheduled"]).order("published_at", { ascending: false }),
    db.from("home_blocks").select("*").order("position"), db.from("categories").select("id,name,kind").order("position")]);
  return <><PageTitle title="Portada" text="Decide qué noticias abren el sitio y en qué orden aparecen las secciones." />
    <HomeManager admin={me.role === "admin"} carousel={((check(car) ?? []) as unknown as { article: Pick }[]).map((c) => c.article).filter(Boolean)} breaking={(check(brk) ?? []) as unknown as (Pick & { breaking_until: string | null })[]} blocks={(check(blocks) ?? []) as HomeBlock[]} categories={cats.data ?? []} /></>;
}
