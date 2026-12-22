import { CategoryManager } from "@/components/admin/CategoryManager";
import { PageTitle } from "@/components/admin/PageTitle";
import { requirePage } from "@/lib/server/auth";
import { check } from "@/lib/server/result";
import { userDb } from "@/lib/supabase/server";
import type { Category } from "@/lib/types";
export const metadata = { title: "Categorías" };
export default async function Categories() {
  await requirePage("editor"); const db = await userDb();
  const cats = (check(await db.from("categories").select("*,articles(count)").order("position").order("name")) ?? []) as (Category & { articles: { count: number }[] })[];
  return <><PageTitle title="Categorías" text="El orden de esta lista es el orden del menú." /><CategoryManager items={cats.map(({ articles, ...c }) => ({ ...c, count: articles[0]?.count ?? 0 }))} /></>;
}
