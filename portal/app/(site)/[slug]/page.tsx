import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategories, getPage, getTeam } from "@/lib/queries";
import { ContactForm } from "@/components/site/ContactForm";
import { CategoryPage } from "./seccion";

export const revalidate = 60;
export const generateStaticParams = () => [];
type P = { params: Promise<{ slug: string }> };
const find = async (slug: string) => (await getCategories()).find((c) => c.slug === slug);

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const cat = await find(slug);
  const canonical = `/${slug}`;
  if (cat) return { title: `Noticias de ${cat.name}`, description: cat.description ?? undefined, alternates: { canonical, types: { "application/rss+xml": `/rss/${slug}.xml` } }, openGraph: { title: `Noticias de ${cat.name}`, url: canonical, images: ["/marca/og-nsc.jpg"] } };
  const page = await getPage(slug);
  if (!page) return {};
  return { title: page.title, description: page.meta_description ?? undefined, alternates: { canonical } };
}

export default async function SlugPage({ params }: P) {
  const { slug } = await params;
  const cat = await find(slug);
  if (cat) return <CategoryPage cat={cat} page={1} />;
  const page = await getPage(slug);
  if (!page) notFound();
  const team = slug === "equipo-editorial" ? await getTeam() : [];
  return (
    <div className="contenedor pb-16 pt-8">
      <h1 className="titular text-[2.3rem] md:text-[3.2rem]">{page.title}</h1>
      <div className="cuerpo mt-7 max-w-[44rem]" dangerouslySetInnerHTML={{ __html: page.body_html }} />
      {team.length > 0 && <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{team.map((t) => <li key={t.id} className="border-t-8 border-rojo pt-4"><h2 className="text-xl font-extrabold">{t.full_name}</h2>{t.position && <p className="font-semibold text-gris">{t.position}</p>}{t.bio && <p className="mt-2 font-serif leading-snug">{t.bio}</p>}</li>)}</ul>}
      {page.form_kind && <div className="mt-10 max-w-3xl"><ContactForm kind={page.form_kind} /></div>}
    </div>
  );
}
