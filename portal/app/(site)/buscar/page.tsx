import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { searchCards } from "@/lib/queries";
import { RowCard } from "@/components/site/Cards";
import { plural } from "@/lib/format";

export const metadata: Metadata = { title: "Buscar noticias", robots: { index: false, follow: true } };
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; pagina?: string }> }) {
  const sp = await searchParams;
  const q = String(Array.isArray(sp.q) ? sp.q[0] : sp.q ?? "").trim().slice(0, 200);
  const page = Math.min(Math.max(Number(sp.pagina) || 1, 1), 100);
  const { items, total } = q.length >= 2 ? await searchCards(q, page) : { items: [], total: 0 };
  const link = (n: number) => `/buscar?q=${encodeURIComponent(q)}&pagina=${n}`;
  return (
    <div className="contenedor pb-16 pt-7">
      <h1 className="seccion-titulo !text-[2.2rem] md:!text-[3rem]">Buscar</h1>
      <form action="/buscar" role="search" className="mt-7 flex h-14 max-w-3xl border-2 border-black">
        <label htmlFor="q" className="sr-only">Buscar noticias</label>
        <input id="q" name="q" type="search" defaultValue={q} required minLength={2} maxLength={200} placeholder="Persona, ciudad o tema" className="w-full min-w-0 px-4 text-lg outline-offset-[-4px]" />
        <button aria-label="Buscar" className="grid w-14 shrink-0 place-items-center bg-rojo text-black"><Search /></button>
      </form>
      {q.length >= 2 && <p className="mt-5 text-lg" role="status">{total ? `${plural(total, "noticia", "noticias")} sobre “${q}”` : `No encontramos noticias sobre “${q}”. Prueba con menos palabras o revisa la ortografía.`}</p>}
      <div className="mt-8 grid gap-x-10 gap-y-8 lg:grid-cols-2">{items.map((a) => <RowCard key={a.id} a={a} />)}</div>
      {total > 12 && <nav aria-label="Páginas de resultados" className="mt-10 flex justify-between font-bold">{page > 1 ? <Link href={link(page - 1)} className="border-2 border-black px-4 py-2.5">Anteriores</Link> : <span />}{page * 12 < total && <Link href={link(page + 1)} className="border-2 border-black px-4 py-2.5">Siguientes</Link>}</nav>}
    </div>
  );
}
