import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleView } from "@/components/site/ArticleView";
import { FULL, getSettings, toArticle } from "@/lib/queries";
import { requirePage } from "@/lib/server/auth";
import { check } from "@/lib/server/result";
import { userDb } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export const metadata = { title: "Vista previa" };
export default async function Preview({ params }: { params: Promise<{ id: string }> }) {
  await requirePage(); const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const row = check(await (await userDb()).from("articles").select(FULL).eq("id", id).maybeSingle());
  if (!row) notFound();
  const a = toArticle(row);
  return <><div className="en-negro sticky top-0 z-50 flex items-center justify-between gap-4 bg-black px-4 py-3 text-white"><p className="font-semibold">Vista previa de la última versión guardada. Solo la ve el equipo.</p><Link href={`/admin/noticias/${id}`} className="underline underline-offset-4">Volver al editor</Link></div>
    <ArticleView a={{ ...a, published_at: a.published_at ?? new Date().toISOString() }} related={[]} social={(await getSettings()).social} /></>;
}
