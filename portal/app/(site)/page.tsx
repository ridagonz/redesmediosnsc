import type { Metadata } from "next";
import Link from "next/link";
import { Carousel } from "@/components/site/Carousel";
import { AdSlot } from "@/components/site/Ads";
import { HomeSection } from "@/components/site/Blocks";
import { Flags, Headline, Meta } from "@/components/site/Cards";
import { getCards, getCarousel, getCategories, getHomeBlocks, getSettings } from "@/lib/queries";
import { isConfigured } from "@/lib/env";

export const revalidate = 60;
export const metadata: Metadata = { alternates: { canonical: "/", types: { "application/rss+xml": "/rss.xml" } } };

export default async function Home() {
  if (!isConfigured) return null;
  const [top, blocks, categories, { social, site }] = await Promise.all([getCarousel(), getHomeBlocks(), getCategories(), getSettings()]);
  const { items: latest } = await getCards({ limit: 6, exclude: top.map((t) => t.id) });
  if (!top.length) {
    return <div className="contenedor py-24"><h1 className="titular text-4xl">{site.name}</h1><p className="mt-4 text-lg">Todavía no hay noticias publicadas. <Link className="underline" href="/admin">Entra al panel</Link> para crear la primera.</p></div>;
  }
  return (
    <>
      <h1 className="sr-only">{site.name}: noticias de Colombia y el mundo</h1>
      <div className="lg:contenedor lg:pt-6">
        <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] lg:gap-7">
          <Carousel items={top} />
          <section aria-labelledby="recientes" className="contenedor flex flex-col pt-7 lg:p-0" data-testid="columna-ultimas">
            <h2 id="recientes" className="border-b-4 border-black pb-2 text-xl font-black italic tracking-tight">Recién publicado</h2>
            <ol className="flex flex-1 flex-col justify-between divide-y divide-linea">{latest.map((a) => (
              <li key={a.id} className="flex flex-col gap-1 py-3"><Meta a={a} /><Headline a={a} size="sm" /><Flags a={a} /></li>))}</ol>
          </section>
        </div>
      </div>
      <AdSlot placement="below_carousel" className="contenedor pt-8" />
      {blocks.map((b, i) => (
        <div key={b.id}>
          <HomeSection block={b} categories={categories} social={social} skip={top.map((t) => t.id)} />
          {(i === 2 || i === 5) && <AdSlot placement="between_blocks" index={i === 2 ? 0 : 1} className="contenedor py-6" />}
        </div>
      ))}
    </>
  );
}
