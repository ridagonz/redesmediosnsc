import Link from "next/link";
import { PageTitle } from "@/components/admin/PageTitle";
import { btn } from "@/components/admin/estilos";
import { fmtDate } from "@/lib/format";
import { requirePage } from "@/lib/server/auth";
import { check } from "@/lib/server/result";
import { userDb } from "@/lib/supabase/server";
export const metadata = { title: "Páginas" };
export default async function Pages() {
  await requirePage("admin");
  const rows = check(await (await userDb()).from("pages").select("slug,title,updated_at").order("position")) ?? [];
  return <><PageTitle title="Páginas" text="Las páginas institucionales y legales enlazadas en el pie del sitio." /><ul className="max-w-3xl divide-y divide-linea border border-linea bg-white">{rows.map((p) => <li key={p.slug} className="flex items-center justify-between gap-3 p-4"><span><strong>{p.title}</strong><span className="block text-sm text-gris">/{p.slug}, editada el {fmtDate(p.updated_at)}</span></span><span className="flex gap-2"><a href={`/${p.slug}`} target="_blank" className={btn("quiet", true)}>Ver</a><Link href={`/admin/paginas/${p.slug}`} className={btn("plain", true)}>Editar</Link></span></li>)}</ul></>;
}
