import { getCards, getCategories, getIndexable, getPagesNav } from "@/lib/queries";
import { deptSlug } from "@/lib/departments";
import { absolute } from "@/lib/env";
import { escapeHtml } from "@/lib/html";
import { xml } from "@/lib/http";
export const revalidate = 600;
export const generateStaticParams = () => [];
const wrap = (urls: string) => xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${urls}</urlset>`);
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const name = (await params).name.replace(/\.xml$/, "");
  if (name === "secciones") {
    const [cats, pages, regions] = await Promise.all([getCategories(), getPagesNav(), getCards({ regions: true, limit: 500 })]);
    const depts = new Set(regions.items.filter((i) => !i.is_demo).map((i) => `/regiones/${deptSlug(i.department!)}`));
    return wrap(["/", ...cats.map((c) => `/${c.slug}`), ...depts, ...pages.map((p) => `/${p.slug}`)].map((u) => `<url><loc>${absolute(u)}</loc></url>`).join(""));
  }
  const m = name.match(/^noticias-(\d{4})-(0[1-9]|1[0-2])$/);
  if (!m) return new Response("No existe", { status: 404 });
  const [y, mo] = [Number(m[1]), Number(m[2])];
  const start = (yy: number, mm: number) => new Date(Date.UTC(yy, mm - 1, 1, 5)).toISOString(); // medianoche en Colombia
  const rows = await getIndexable(start(y, mo), start(y, mo + 1));
  return wrap(rows.map((a) => `<url><loc>${absolute(`/noticia/${a.slug}`)}</loc><lastmod>${new Date(a.content_updated_at ?? a.published_at).toISOString()}</lastmod>${a.cover_url ? `<image:image><image:loc>${escapeHtml(a.cover_url)}</image:loc></image:image>` : ""}</url>`).join(""));
}
