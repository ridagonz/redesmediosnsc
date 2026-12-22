import { notFound } from "next/navigation";
import Link from "next/link";
import type { Category } from "@/lib/types";
import { Listing, PAGE_SIZE } from "@/components/site/Listing";
import { VideoRail } from "@/components/site/Blocks";
import { getCards } from "@/lib/queries";
import { deptSlug } from "@/lib/departments";
import { jsonLd } from "@/lib/html";
import { absolute } from "@/lib/env";

const filterFor = (c: Category) => (c.kind === "video" ? { video: true } : c.kind === "regions" ? { regions: true } : { categoryId: c.id });

export async function CategoryPage({ cat, page }: { cat: Category; page: number }) {
  const { items, total } = await getCards({ ...filterFor(cat), limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
  if (page > 1 && !items.length) notFound();
  const vertical = cat.kind === "video" && page === 1 ? items.filter((i) => i.video_vertical) : [];
  const depts = cat.kind === "regions" ? [...new Set((await getCards({ regions: true, limit: 500 })).items.map((i) => i.department!))].sort((a, b) => a.localeCompare(b, "es")) : [];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Inicio", item: absolute("/") }, { "@type": "ListItem", position: 2, name: cat.name, item: absolute(`/${cat.slug}`) }] }) }} />
      {vertical.length > 0 && <div className="en-negro bg-black py-8 text-white"><div className="contenedor"><VideoRail items={vertical} /></div></div>}
      <Listing title={cat.name} description={cat.description} items={items} total={total} page={page} base={`/${cat.slug}`} category={cat.kind !== "normal"}>
        {depts.length > 0 && <nav aria-label="Departamentos" className="mt-6"><ul className="flex flex-wrap gap-2">{depts.map((d) => <li key={d}><Link href={`/regiones/${deptSlug(d)}`} className="inline-flex min-h-11 items-center bg-humo px-4 font-bold hover:bg-black hover:text-white">{d}</Link></li>)}</ul></nav>}
      </Listing>
    </>
  );
}
