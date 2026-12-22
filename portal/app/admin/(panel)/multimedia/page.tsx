import { MediaLibrary } from "@/components/admin/MediaLibrary";
import { PageTitle } from "@/components/admin/PageTitle";
import { can, requirePage } from "@/lib/server/auth";
import { check } from "@/lib/server/result";
import { userDb } from "@/lib/supabase/server";
import type { Media } from "@/lib/types";
export const metadata = { title: "Multimedia" };
export default async function MediaPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePage(), sp = await searchParams, kind = sp.tipo === "video" ? "video" : "image", q = (sp.q ?? "").trim(), page = Math.max(1, Number(sp.pagina) || 1), size = 40;
  let s = (await userDb()).from("media").select("*", { count: "exact" }).eq("kind", kind);
  if (q) s = s.textSearch("search", q, { type: "websearch", config: "public.es" });
  const r = await s.order("created_at", { ascending: false }).range((page - 1) * size, page * size - 1);
  return <><PageTitle title="Multimedia" text="Fotos y videos con su crédito y derechos de uso." /><MediaLibrary key={`${kind}${q}${page}`} items={(check(r) ?? []) as Media[]} kind={kind} q={q} page={page} pages={Math.ceil((r.count ?? 0) / size)} editor={can(me, "editor")} userId={me.id} /></>;
}
