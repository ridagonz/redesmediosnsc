import "server-only";
import type { Card } from "./types";
import { SITE_URL, absolute } from "./env";
import { cdata, escapeHtml } from "./html";

export const rss = (title: string, description: string, self: string, link: string, items: Card[]) => `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/"><channel>
<title>${escapeHtml(title)}</title><link>${absolute(link)}</link><description>${escapeHtml(description)}</description><language>es-CO</language>
<atom:link href="${absolute(self)}" rel="self" type="application/rss+xml"/><image><url>${SITE_URL}/marca/logo-nsc.png</url><title>${escapeHtml(title)}</title><link>${absolute(link)}</link></image>
${items.map((a) => `<item><title>${escapeHtml(a.title)}</title><link>${absolute(`/noticia/${a.slug}`)}</link><guid isPermaLink="false">${a.id}</guid><pubDate>${new Date(a.published_at).toUTCString()}</pubDate>${a.category ? `<category>${escapeHtml(a.category.name)}</category>` : ""}<description>${cdata(a.subtitle)}</description>${a.cover_url ? `<media:content url="${escapeHtml(a.cover_url)}" medium="image"/>` : ""}</item>`).join("\n")}
</channel></rss>`;
