import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { deptBySlug } from "@/lib/departments";
import { getCards } from "@/lib/queries";
import { Listing } from "@/components/site/Listing";
import { Latest } from "@/components/site/Latest";

export const revalidate = 60;
export const generateStaticParams = () => [];
type P = { params: Promise<{ departamento: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const slug = (await params).departamento, d = deptBySlug(slug);
  return d ? { title: `Noticias de ${d}`, description: `Últimas noticias de ${d}, Colombia.`, alternates: { canonical: `/regiones/${slug}` } } : {};
}
export default async function Dept({ params }: P) {
  const d = deptBySlug((await params).departamento);
  if (!d) notFound();
  const { items, total } = await getCards({ department: d, limit: 13 });
  if (total <= 13) return <Listing title={d} items={items} total={items.length} page={1} base="" category />;
  return <div className="contenedor pb-12 pt-7"><h1 className="seccion-titulo mb-8 !text-[2.2rem] md:!text-[3rem]">{d}</h1><Latest initial={items} total={total} query={`department=${encodeURIComponent(d)}`} live={false} /></div>;
}
