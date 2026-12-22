import "server-only";
import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import { UserError } from "@/lib/server/auth";
import { checkUrl, safeFetch, USER_AGENT } from "@/lib/server/safe-fetch";

export type Extracted = { url: string; text: string; title: string; source: string; author: string | null; published_at: string | null; kind: "web" | "social" | "texto"; image: string | null };
const PASTE = "Copia el texto y pégalo en el campo de abajo para continuar.";

/** Misma URL aunque cambien parámetros de campaña, www o la barra final. */
export function urlKey(raw: string) {
  const u = new URL(raw);
  [...u.searchParams.keys()].forEach((k) => { if (/^(utm_|fbclid|gclid|igsh|igshid|mibextid|ref$|si$|s$|t$)/i.test(k)) u.searchParams.delete(k); });
  u.searchParams.sort();
  return `${u.hostname.replace(/^(www|m|amp|mobile)\./, "")}${u.pathname.replace(/\/(amp\/?)?$/, "")}${u.search}`.toLowerCase();
}

/** Respeta robots.txt: si el medio no autoriza robots, el equipo decide y pega el texto a mano. */
export function robotsAllows(txt: string, path: string, agent = "noticiassincuentosbot") {
  type G = { agents: string[]; rules: { allow: boolean; path: string }[] };
  const groups: G[] = []; let g: G | null = null, open = false;
  for (const line of txt.split(/\r?\n/)) {
    const m = line.replace(/#.*/, "").match(/^\s*(user-agent|allow|disallow)\s*:\s*(.*?)\s*$/i);
    if (!m) continue;
    const k = m[1].toLowerCase();
    if (k === "user-agent") { if (!g || !open) { g = { agents: [], rules: [] }; groups.push(g); open = true; } g.agents.push(m[2].toLowerCase()); }
    else if (g) { open = false; if (m[2]) g.rules.push({ allow: k === "allow", path: m[2] }); }
  }
  const mine = groups.filter((x) => x.agents.some((a) => a !== "*" && agent.includes(a)));
  const rules = (mine.length ? mine : groups.filter((x) => x.agents.includes("*"))).flatMap((x) => x.rules);
  const hit = rules.filter((r) => new RegExp("^" + r.path.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\$(?!$)/g, "\\$")).test(path))
    .sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))[0];
  return hit ? hit.allow : true;
}

/** linkedom solo arma el body si el documento trae la etiqueta html completa. */
const plainText = (html: string) => parseHTML(`<!doctype html><html><body>${html}</body></html>`).document.body.textContent ?? "";
const iso = (s?: string | null) => { const d = s ? new Date(s) : null; return d && !Number.isNaN(+d) ? d.toISOString() : null; };

export function parseArticle(html: string, url: string): Extracted {
  const { document } = parseHTML(html);
  const meta = (...names: string[]) => { for (const n of names) { const v = document.querySelector(`meta[property="${n}"],meta[name="${n}"]`)?.getAttribute("content"); if (v?.trim()) return v.trim(); } return null; };
  const ld: Record<string, unknown>[] = [];
  document.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
    try { const j = JSON.parse(s.textContent ?? ""); ld.push(...[j].flat().flatMap((x) => (x && typeof x === "object" ? (Array.isArray(x["@graph"]) ? x["@graph"] : [x]) : []))); } catch { /* JSON-LD roto: se ignora */ }
  });
  const news = ld.find((x) => /Article|NewsArticle|BlogPosting|ReportageNewsArticle/.test(String(x?.["@type"])));
  if (news && String(news.isAccessibleForFree).toLowerCase() === "false")
    throw new UserError(`Esta noticia es solo para suscriptores del medio original y no se puede importar. Si tienes autorización para usarla: ${PASTE}`, 403);
  const image = meta("og:image");
  const site = meta("og:site_name") ?? new URL(url).hostname.replace(/^www\./, "");
  const published = iso(meta("article:published_time", "date", "pubdate", "DC.date.issued") ?? (news?.datePublished as string) ?? document.querySelector("time[datetime]")?.getAttribute("datetime"));
  const ogTitle = meta("og:title");
  const parsed = new Readability(document as unknown as Document, { charThreshold: 200 }).parse();
  const text = (parsed?.content ? plainText(parsed.content.replace(/<\/(p|h\d|li|blockquote)>/g, "</$1>\n\n")) : parsed?.textContent ?? "") ?? "";
  const clean = text.replace(/[ \t]+/g, " ").replace(/\s*\n\s*\n\s*/g, "\n\n").trim();
  if (clean.length < 250) throw new UserError(`No encontramos texto suficiente en esa página. ${PASTE}`, 422);
  return { url, text: clean.slice(0, 40_000), title: ogTitle ?? parsed?.title ?? "", source: site, author: parsed?.byline?.slice(0, 120) || meta("author"), published_at: published, kind: "web", image };
}

async function oembed(endpoint: string, url: string, source: string): Promise<Extracted> {
  const r = await safeFetch(endpoint, { maxBytes: 500_000, accept: "application/json", types: /json/ });
  const j = JSON.parse(r.buffer.toString("utf8")) as { title?: string; author_name?: string; html?: string };
  const text = (j.title || plainText(j.html ?? "") || "").trim();
  if (text.length < 40) throw new UserError(`${source} no entrega el texto de esta publicación. ${PASTE}`, 422);
  return { url, text, title: "", source: `${j.author_name ? `${j.author_name} en ` : ""}${source}`, author: j.author_name ?? null, published_at: null, kind: "social", image: null };
}

export async function extractUrl(raw: string): Promise<Extracted> {
  const u = checkUrl(raw), host = u.hostname.replace(/^(www|m|vm|vt)\./, ""), q = encodeURIComponent(u.toString());
  if (host === "tiktok.com") return oembed(`https://www.tiktok.com/oembed?url=${q}`, u.toString(), "TikTok");
  if (host === "youtube.com" || host === "youtu.be") return oembed(`https://www.youtube.com/oembed?format=json&url=${q}`, u.toString(), "YouTube");
  if (host === "instagram.com" || host === "facebook.com" || host === "fb.watch") {
    const token = process.env.META_OEMBED_TOKEN, ig = host === "instagram.com";
    if (!token) throw new UserError(`${ig ? "Instagram" : "Facebook"} solo permite leer publicaciones con una credencial oficial de Meta, que aún no está configurada. ${PASTE}`, 422);
    const type = ig ? "instagram_oembed" : /video|reel|watch/.test(u.pathname) ? "oembed_video" : "oembed_post";
    return oembed(`https://graph.facebook.com/v23.0/${type}?url=${q}&access_token=${encodeURIComponent(token)}`, u.toString(), ig ? "Instagram" : "Facebook");
  }
  if (host === "x.com" || host === "twitter.com") return oembed(`https://publish.twitter.com/oembed?omit_script=1&url=${q}`, u.toString(), "X");

  const robots = await safeFetch(`${u.origin}/robots.txt`, { maxBytes: 600_000, accept: "text/plain", types: /text|octet/, timeout: 6000 }).then((r) => r.buffer.toString("utf8"), () => "");
  if (!robotsAllows(robots, u.pathname + u.search)) throw new UserError(`${host} no autoriza la lectura automática de esa página (robots.txt). ${PASTE}`, 403);
  const r = await safeFetch(u.toString(), { maxBytes: 4_000_000, accept: "text/html,application/xhtml+xml", types: /html/ });
  const charset = r.type.match(/charset=["']?([\w-]+)/i)?.[1] ?? r.buffer.subarray(0, 2048).toString("latin1").match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1] ?? "utf-8";
  let html: string;
  try { html = new TextDecoder(charset).decode(r.buffer); } catch { html = r.buffer.toString("utf8"); }
  return parseArticle(html, r.url);
}
export { USER_AGENT };
