import Link from "next/link";
import { FilePlus2 } from "lucide-react";
import { PageTitle } from "@/components/admin/PageTitle";
import { RowActions } from "@/components/admin/RowActions";
import { StatusBadge } from "@/components/admin/ui";
import { btn, inputCls } from "@/components/admin/estilos";
import { fmtDateTime, plural } from "@/lib/format";
import { can, requirePage } from "@/lib/server/auth";
import { check } from "@/lib/server/result";
import { userDb } from "@/lib/supabase/server";
import type { Status } from "@/lib/types";
export const metadata = { title: "Noticias" };
const TABS = [["todas", "Todas"], ["publicadas", "Publicadas"], ["programadas", "Programadas"], ["revision", "En revisión"], ["borradores", "Borradores"], ["archivadas", "Archivadas"], ["papelera", "Papelera"]] as const;
const SIZE = 25;
type Row = { id: string; title: string; slug: string; status: Status; updated_at: string; published_at: string | null; deleted_at: string | null; byline: string; view_count: number; is_demo: boolean; origin: string; author_id: string | null; category: { name: string } | null; author: { full_name: string } | null };
export default async function NewsList({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePage(), sp = await searchParams, db = await userDb();
  const tab = TABS.some(([k]) => k === sp.estado) ? sp.estado! : "todas", q = (sp.q ?? "").trim(), cat = /^[0-9a-f-]{36}$/.test(sp.categoria ?? "") ? sp.categoria! : "", page = Math.max(1, Number(sp.pagina) || 1), now = new Date().toISOString();
  let s = db.from("articles").select("id,title,slug,status,updated_at,published_at,deleted_at,byline,view_count,is_demo,origin,author_id,category:categories(name),author:profiles!articles_author_id_fkey(full_name)", { count: "exact" });
  s = tab === "papelera" ? s.not("deleted_at", "is", null) : s.is("deleted_at", null);
  if (tab === "publicadas") s = s.in("status", ["published", "scheduled"]).lte("published_at", now);
  if (tab === "programadas") s = s.eq("status", "scheduled").gt("published_at", now);
  if (tab === "revision") s = s.eq("status", "review");
  if (tab === "borradores") s = s.eq("status", "draft");
  if (tab === "archivadas") s = s.eq("status", "archived");
  if (cat) s = s.eq("category_id", cat);
  const term = q.replace(/[%,()\\*]/g, " ").trim();
  if (term) s = s.ilike("title", `%${term}%`);
  s = tab === "publicadas" ? s.order("published_at", { ascending: false }) : tab === "programadas" ? s.order("published_at") : tab === "todas" ? s.order("published_at", { ascending: false, nullsFirst: true }).order("updated_at", { ascending: false }) : s.order("updated_at", { ascending: false });
  const [r, cats] = await Promise.all([s.range((page - 1) * SIZE, page * SIZE - 1), db.from("categories").select("id,name").order("position")]);
  if (r.error && r.error.code !== "PGRST103") throw new Error(r.error.message);
  const rows = (r.data ?? []) as unknown as Row[], total = r.count ?? 0;
  const link = (o: Record<string, string>) => { const u = new URLSearchParams(Object.entries({ estado: tab, q, categoria: cat, ...o }).filter(([, v]) => v)); return `/admin/noticias?${u}`; };
  return (
    <>
      <PageTitle title="Noticias"><Link href="/admin/noticias/nueva" className={btn("main")}><FilePlus2 size={18} />Escribir noticia</Link></PageTitle>
      <nav aria-label="Estado" className="sin-barra flex overflow-x-auto border-b border-black/45">{TABS.map(([k, l]) => <Link key={k} href={link({ estado: k })} aria-current={tab === k ? "page" : undefined} className="whitespace-nowrap border-b-4 border-transparent px-3.5 py-2.5 font-semibold hover:bg-white aria-[current=page]:border-rojo">{l}</Link>)}</nav>
      <form className="my-4 flex flex-wrap gap-2"><input type="hidden" name="estado" value={tab} />
        <input name="q" defaultValue={q} aria-label="Buscar por titular" placeholder="Buscar por titular" className={`${inputCls} !mt-0 min-w-48 !w-auto flex-1`} />
        <select name="categoria" defaultValue={cat} aria-label="Categoría" className={`${inputCls} !mt-0 !w-auto`}><option value="">Todas las categorías</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <button className={btn("plain")}>Filtrar</button></form>
      <p className="mb-2 text-sm text-gris">{plural(total, "noticia", "noticias")}</p>
      {rows.length ? <ul className="divide-y divide-linea border border-linea bg-white" data-testid="lista-noticias">{rows.map((a) => (
        <li key={a.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0"><Link href={`/admin/noticias/${a.id}`} className="text-[1.0625rem] font-bold leading-snug hover:underline">{a.title}</Link>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gris"><StatusBadge s={a.status} />{a.is_demo && <span className="font-semibold text-ambar">Demostración</span>}{a.origin === "ia" && <span className="font-semibold text-ambar">Redactada con IA</span>}{a.origin === "api" && <span>Creada por integración</span>}
              <span>{a.category?.name ?? "Sin categoría"}</span><span>{a.author?.full_name ?? a.byline}</span><span>{a.published_at && ["published", "scheduled"].includes(a.status) ? fmtDateTime(a.published_at) : `Editada el ${fmtDateTime(a.updated_at)}`}</span>{a.view_count > 0 && <span>{plural(a.view_count, "visita", "visitas")}</span>}</p></div>
          <RowActions a={{ id: a.id, title: a.title, slug: a.slug, status: a.status, live: Boolean(a.published_at && a.published_at <= now && ["published", "scheduled"].includes(a.status) && !a.deleted_at), trashed: Boolean(a.deleted_at) }} editor={can(me, "editor")} admin={me.role === "admin"} own={a.author_id === me.id} /></li>))}</ul>
        : <p className="border border-linea bg-white p-8">{q || cat ? "Ninguna noticia coincide con los filtros." : tab === "papelera" ? "La papelera está vacía." : "No hay noticias en este estado."}</p>}
      {total > SIZE && <nav aria-label="Páginas" className="mt-5 flex items-center justify-between">{page > 1 ? <Link className={btn()} href={link({ pagina: String(page - 1) })}>Anteriores</Link> : <span />}<span>Página {page} de {Math.ceil(total / SIZE)}</span>{page * SIZE < total ? <Link className={btn()} href={link({ pagina: String(page + 1) })}>Siguientes</Link> : <span />}</nav>}
    </>
  );
}
