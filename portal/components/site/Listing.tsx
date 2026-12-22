import Link from "next/link";
import type { Card } from "@/lib/types";
import { AdSlot } from "./Ads";
import { RowCard, LeadCard } from "./Cards";

export const PAGE_SIZE = 13;

/** Listado de sección, etiqueta o departamento con páginas enlazables para buscadores. */
export async function Listing({ title, description, items, total, page, base, children, category = false }: {
  title: string; description?: string | null; items: Card[]; total: number; page: number; base: string; children?: React.ReactNode; category?: boolean;
}) {
  const [first, ...rest] = items;
  const pages = Math.ceil(total / PAGE_SIZE);
  const side = await AdSlot({ placement: "sidebar" });
  const href = (n: number) => (n === 1 ? base : `${base}/pagina/${n}`);
  return (
    <div className="contenedor pb-12 pt-7">
      <h1 className="seccion-titulo !text-[2.2rem] md:!text-[3rem]">{title}</h1>
      {description && page === 1 && <p className="mt-4 max-w-[62ch] font-serif text-lg leading-snug text-gris">{description}</p>}
      {children}
      {!first ? <p className="mt-10 text-lg">Todavía no hay noticias en esta sección. <Link href="/" className="underline underline-offset-4">Ver la portada</Link></p> : (
        <div className={`mt-8 grid gap-10 ${side ? "lg:grid-cols-[minmax(0,1fr)_300px]" : ""}`}>
          <div>
            {page === 1 && <div className="border-b-4 border-black pb-9"><LeadCard a={first} category={category} /></div>}
            <div className={`grid gap-x-10 gap-y-8 pt-9 ${side ? "" : "lg:grid-cols-2"}`}>{(page === 1 ? rest : items).map((a) => <RowCard key={a.id} a={a} category={category} />)}</div>
            {pages > 1 && (
              <nav aria-label="Páginas" className="mt-10 flex items-center justify-between gap-4 border-t border-linea pt-5 font-bold">
                {page > 1 ? <Link rel="prev" href={href(page - 1)} className="border-2 border-black px-4 py-2.5 hover:bg-black hover:text-white">Más recientes</Link> : <span />}
                <span className="text-sm font-semibold text-gris">Página {page} de {pages}</span>
                {page < pages ? <Link rel="next" href={href(page + 1)} className="border-2 border-black px-4 py-2.5 hover:bg-black hover:text-white">Más antiguas</Link> : <span />}
              </nav>
            )}
          </div>
          {side && <div className="hidden lg:block"><div className="sticky top-20">{side}</div></div>}
        </div>
      )}
    </div>
  );
}
