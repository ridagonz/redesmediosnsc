import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getCategories } from "@/lib/queries";
import { CategoryPage } from "../../seccion";

export const revalidate = 300;
export const generateStaticParams = () => [];
type P = { params: Promise<{ slug: string; n: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug, n } = await params;
  const cat = (await getCategories()).find((c) => c.slug === slug);
  return cat ? { title: `Noticias de ${cat.name}, página ${n}`, alternates: { canonical: `/${slug}/pagina/${n}` } } : {};
}
export default async function Paged({ params }: P) {
  const { slug, n } = await params;
  const page = /^[1-9]\d{0,3}$/.test(n) ? Number(n) : 0;
  const cat = (await getCategories()).find((c) => c.slug === slug);
  if (!page || !cat) notFound();
  if (page === 1) permanentRedirect(`/${slug}`);
  return <CategoryPage cat={cat} page={page} />;
}
