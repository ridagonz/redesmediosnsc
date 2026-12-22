import { getIndexable } from "@/lib/queries";
import { absolute } from "@/lib/env";
import { escapeHtml } from "@/lib/html";
import { xml } from "@/lib/http";
export const revalidate = 60;
/** Google News: solo lo publicado en las últimas 48 horas, máximo 1.000. */
export async function GET() {
  const rows = (await getIndexable(new Date(Date.now() - 48 * 3600_000).toISOString())).slice(0, 1000);
  return xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">${rows.map((a) => `<url><loc>${absolute(`/noticia/${a.slug}`)}</loc><news:news><news:publication><news:name>Noticias Sin Cuentos</news:name><news:language>es</news:language></news:publication><news:publication_date>${new Date(a.published_at).toISOString()}</news:publication_date><news:title>${escapeHtml(a.title)}</news:title></news:news></url>`).join("")}</urlset>`);
}
