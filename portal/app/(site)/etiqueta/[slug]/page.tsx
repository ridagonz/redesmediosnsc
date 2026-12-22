import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCards, getTag } from "@/lib/queries";
import { Latest } from "@/components/site/Latest";

export const revalidate = 60;
export const generateStaticParams = () => [];
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = await getTag((await params).slug);
  if (!t) return {};
  const { total } = await getCards({ tagId: t.id, limit: 1 });
  // Etiquetas con pocas noticias no aportan a buscadores: se rastrean pero no se indexan
  return { title: `${t.name}: noticias`, description: `Todas las noticias sobre ${t.name} en Noticias Sin Cuentos.`, alternates: { canonical: `/etiqueta/${t.slug}` }, ...(total < 3 ? { robots: { index: false, follow: true } } : {}) };
}
export default async function TagPage({ params }: P) {
  const t = await getTag((await params).slug);
  if (!t) notFound();
  const { items, total } = await getCards({ tagId: t.id, limit: 12 });
  return <div className="contenedor pb-12 pt-7"><h1 className="seccion-titulo mb-8 !text-[2.2rem] md:!text-[3rem]">{t.name}</h1>
    {items.length ? <Latest initial={items} total={total} query={`tag=${t.id}`} live={false} /> : <p className="text-lg">Todavía no hay noticias publicadas con esta etiqueta.</p>}</div>;
}
