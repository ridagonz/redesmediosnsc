import { getCards, getCategories, getSettings } from "@/lib/queries";
import { rss } from "@/lib/rss";
import { xml } from "@/lib/http";
export const revalidate = 300;
export const generateStaticParams = () => [];
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug.replace(/\.xml$/, "");
  const cat = (await getCategories()).find((c) => c.slug === slug);
  if (!cat) return new Response("No existe", { status: 404 });
  const [{ items }, { site }] = await Promise.all([getCards({ limit: 40, ...(cat.kind === "video" ? { video: true } : cat.kind === "regions" ? { regions: true } : { categoryId: cat.id }) }), getSettings()]);
  return xml(rss(`${cat.name} | ${site.name}`, cat.description ?? "", `/rss/${slug}.xml`, `/${slug}`, items.filter((i) => !i.is_demo)));
}
