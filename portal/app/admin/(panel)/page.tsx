import Link from "next/link";
import { FilePlus2, LayoutTemplate, Link2, Upload } from "lucide-react";
import { DemoBanner } from "@/components/admin/DemoBanner";
import { PageTitle } from "@/components/admin/PageTitle";
import { Panel, StatusBadge } from "@/components/admin/ui";
import { btn } from "@/components/admin/estilos";
import { VisitsChart } from "@/components/admin/VisitsChart";
import { dayKey, fmtDateTime, fmtShort, TZ } from "@/lib/format";
import { can, requirePage } from "@/lib/server/auth";
import { check } from "@/lib/server/result";
import { userDb } from "@/lib/supabase/server";
import type { Status } from "@/lib/types";

type Row = { id: string; title: string; status: Status; updated_at: string; published_at: string | null };
export default async function Dashboard({ searchParams }: { searchParams: Promise<{ motivo?: string }> }) {
  const me = await requirePage(), db = await userDb(), editor = can(me, "editor"), { motivo } = await searchParams;
  const now = new Date(), iso = now.toISOString(), today = dayKey(now), start = `${today}T00:00:00-05:00`;
  const head = { count: "exact" as const, head: true };
  const base = () => { const q = db.from("articles").select("id", head).is("deleted_at", null); return editor ? q : q.eq("author_id", me.id); };
  const days = Array.from({ length: 14 }, (_, i) => dayKey(new Date(now.getTime() - (13 - i) * 86400_000)));
  const list = () => { const q = db.from("articles").select("id,title,status,updated_at,published_at").is("deleted_at", null); return editor ? q : q.eq("author_id", me.id); };
  const [total, todayN, review, sched, drafts, visits, top, pending, next, demo] = await Promise.all([
    base().in("status", ["published", "scheduled"]).lte("published_at", iso), base().in("status", ["published", "scheduled"]).gte("published_at", start).lte("published_at", iso),
    base().eq("status", "review"), base().eq("status", "scheduled").gt("published_at", iso), base().eq("status", "draft"),
    db.rpc("visits_by_day", { from_day: days[0] }), db.rpc("most_read", { lim: 5 }),
    list().in("status", editor ? ["review"] : ["draft", "review"]).order("updated_at", { ascending: false }).limit(6),
    list().eq("status", "scheduled").gt("published_at", iso).order("published_at").limit(5),
    db.from("articles").select("id", head).eq("is_demo", true)]);
  [total, todayN, review, sched, drafts].forEach((r) => { if (r.error) throw new Error(r.error.message); });
  const perDay = new Map(((check(visits) ?? []) as { day: string; views: number }[]).map((v) => [v.day, Number(v.views)]));
  const label = new Intl.DateTimeFormat("es-CO", { timeZone: TZ, day: "numeric", month: "long" });
  const series = days.map((day) => ({ day, label: label.format(new Date(`${day}T12:00:00-05:00`)), views: perDay.get(day) ?? 0 }));
  const ranked = (check(top) ?? []) as { id: string; views: number }[];
  const titles = ranked.length ? check(await db.from("articles").select("id,title,slug").in("id", ranked.map((r) => r.id))) ?? [] : [];
  const tiles: [string, number, string][] = [["Publicadas", total.count ?? 0, "publicadas"], ["Publicadas hoy", todayN.count ?? 0, "publicadas"], ["Por revisar", review.count ?? 0, "revision"], ["Programadas", sched.count ?? 0, "programadas"], ["Borradores", drafts.count ?? 0, "borradores"]];
  const List = ({ rows, empty, when }: { rows: Row[]; empty: string; when: (r: Row) => string }) => rows.length ? <ul className="divide-y divide-linea">{rows.map((r) => <li key={r.id}><Link href={`/admin/noticias/${r.id}`} className="flex items-start justify-between gap-4 py-2.5 hover:underline"><span className="font-semibold leading-snug">{r.title}</span><span className="flex shrink-0 flex-col items-end gap-1 text-sm text-gris"><StatusBadge s={r.status} />{when(r)}</span></Link></li>)}</ul> : <p className="text-gris">{empty}</p>;
  return (
    <>
      <PageTitle title={`Hola, ${me.full_name.split(" ")[0]}`} text={editor ? "Esto es lo que necesita atención hoy." : "Tus noticias y su estado."}>
        <Link href="/admin/noticias/nueva" className={btn("main")}><FilePlus2 size={18} />Escribir noticia</Link>
        <Link href="/admin/importar" className={btn()}><Link2 size={18} />Crear desde un enlace</Link>
        <Link href="/admin/multimedia" className={btn()}><Upload size={18} />Subir archivos</Link>
        {editor && <Link href="/admin/portada" className={btn()}><LayoutTemplate size={18} />Ordenar portada</Link>}
      </PageTitle>
      {motivo === "permiso" && <p role="alert" className="mb-5 border-l-8 border-rojo bg-white p-4 font-semibold">Tu rol no da acceso a esa sección.</p>}
      {(demo.count ?? 0) > 0 && <DemoBanner count={demo.count!} admin={me.role === "admin"} />}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{tiles.map(([l, v, t]) => <Link key={l} href={`/admin/noticias?estado=${t}`} className="flex flex-col-reverse border border-linea bg-white p-4 hover:border-black"><dt className="text-[0.9375rem] text-gris">{l}</dt><dd className="text-3xl font-extrabold">{v.toLocaleString("es-CO")}</dd></Link>)}</dl>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Panel title={editor ? "Por revisar" : "En trabajo"}><List rows={(check(pending) ?? []) as Row[]} empty={editor ? "No hay noticias pendientes de revisión." : "No tienes borradores. Escribe una noticia o créala desde un enlace."} when={(r) => fmtShort(r.updated_at)} /></Panel>
        <Panel title="Próximas a publicarse"><List rows={(check(next) ?? []) as Row[]} empty="No hay noticias programadas." when={(r) => fmtDateTime(r.published_at!)} /></Panel>
        <Panel title="Visitas a noticias, últimos 14 días"><VisitsChart days={series} /></Panel>
        <Panel title="Lo más leído en 24 horas">{ranked.length ? <ol className="divide-y divide-linea">{ranked.map((r) => { const a = titles.find((t) => t.id === r.id); return a && <li key={r.id} className="flex items-start justify-between gap-4 py-2.5"><Link href={`/admin/noticias/${a.id}`} className="font-semibold leading-snug hover:underline">{a.title}</Link><span className="shrink-0 tabular-nums">{Number(r.views).toLocaleString("es-CO")}</span></li>; })}</ol> : <p className="text-gris">Todavía no hay visitas registradas en las últimas 24 horas.</p>}</Panel>
      </div>
    </>
  );
}
