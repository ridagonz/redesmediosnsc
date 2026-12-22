import { getIndexable } from "@/lib/queries";
import { absolute } from "@/lib/env";
import { dayKey } from "@/lib/format";
import { xml } from "@/lib/http";
export const revalidate = 600;
/** Índice: secciones + un sitemap por mes. Crece sin acercarse al límite de 50.000 URL por archivo. */
export async function GET() {
  const months = new Set((await getIndexable()).map((a) => dayKey(a.published_at).slice(0, 7)));
  const maps = ["secciones", ...[...months].map((m) => `noticias-${m}`)];
  return xml(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${maps.map((m) => `<sitemap><loc>${absolute(`/sitemaps/${m}.xml`)}</loc></sitemap>`).join("")}</sitemapindex>`);
}
