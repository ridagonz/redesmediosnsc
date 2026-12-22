import { PageTitle } from "@/components/admin/PageTitle";
import { TagManager } from "@/components/admin/TagManager";
import { requirePage } from "@/lib/server/auth";
import { check } from "@/lib/server/result";
import { userDb } from "@/lib/supabase/server";
export const metadata = { title: "Etiquetas" };
export default async function Tags() {
  await requirePage("editor");
  const t = (check(await (await userDb()).from("tags").select("id,name,slug,article_tags(count)").order("name").limit(1000)) ?? []) as { id: string; name: string; slug: string; article_tags: { count: number }[] }[];
  return <><PageTitle title="Etiquetas" text="Se crean al escribir noticias. Aquí corriges nombres o borras las que sobran." /><TagManager items={t.map((x) => ({ id: x.id, name: x.name, count: x.article_tags[0]?.count ?? 0 }))} /></>;
}
