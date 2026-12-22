import sanitizeHtml from "sanitize-html";
import { SITE_URL, SUPABASE_URL } from "./env";
import { parseEmbed } from "./embeds";

const ownImage = (src: string) =>
  src.startsWith(`${SUPABASE_URL}/storage/v1/object/public/`) || /^\/(?!\/)/.test(src);

/** Limpia el HTML antes de guardarlo. Solo pasa lo que el editor puede crear. */
export function cleanBody(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ["p", "h2", "h3", "strong", "em", "s", "a", "ul", "ol", "li", "blockquote", "br", "hr", "figure", "figcaption", "img"],
    allowedAttributes: {
      a: ["href", "target", "rel"], img: ["src", "alt", "width", "height"],
      figure: ["data-embed", "data-image", "data-credit"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    transformTags: {
      b: "strong", i: "em", h1: "h2", h4: "h3",
      a: (tagName, attribs) => {
        const external = /^https?:/.test(attribs.href ?? "") && !attribs.href.startsWith(SITE_URL);
        return { tagName, attribs: { href: attribs.href ?? "", ...(external ? { target: "_blank", rel: "noopener" } : {}) } };
      },
    },
    exclusiveFilter: (f) =>
      (f.tag === "img" && !ownImage(f.attribs.src ?? "")) ||
      (f.tag === "figure" && "data-embed" in f.attribs && !parseEmbed(f.attribs["data-embed"])) ||
      (f.tag === "p" && !f.text.trim() && !f.mediaChildren.length),
  }).trim();
}

export type BodyPart = { html: string } | { embed: string } | { ad: true };

const nextImage = (src: string, w: number) => `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75`;

/** Divide el cuerpo para insertar reproductores y pauta, y sirve las fotos en AVIF/WebP según pantalla. */
export function bodyParts(html: string): BodyPart[] {
  const optimized = html.replace(/<img src="([^"]+)"/g, (_, src: string) => {
    const url = src.replace(/&amp;/g, "&");
    const set = [640, 828, 1200].map((w) => `${nextImage(url, w)} ${w}w`).join(", ").replace(/&/g, "&amp;");
    return `<img loading="lazy" decoding="async" src="${nextImage(url, 828).replace(/&/g, "&amp;")}" srcset="${set}" sizes="(max-width: 760px) 100vw, 720px"`;
  });
  const out: BodyPart[] = [];
  let paragraphs = 0, adDone = false;
  const pushHtml = (chunk: string) => {
    if (!chunk.trim()) return;
    let from = 0;
    for (const m of chunk.matchAll(/<\/p>/g)) {
      paragraphs++;
      if (!adDone && paragraphs === 3) {
        const cut = m.index + 4;
        // No partir listas ni citas, y dejar al menos un bloque después del anuncio
        const before = chunk.slice(0, cut);
        const nested = ["ul", "ol", "blockquote"].some((t) => before.split(`<${t}`).length !== before.split(`</${t}>`).length);
        if (nested) { paragraphs--; continue; }
        out.push({ html: chunk.slice(from, cut) }, { ad: true });
        from = cut; adDone = true;
      }
    }
    if (chunk.slice(from).trim()) out.push({ html: chunk.slice(from) });
  };
  const re = /<figure data-embed="([^"]+)"[^>]*>[\s\S]*?<\/figure>/g;
  let last = 0;
  for (const m of optimized.matchAll(re)) {
    pushHtml(optimized.slice(last, m.index));
    out.push({ embed: m[1].replace(/&amp;/g, "&") });
    last = m.index + m[0].length;
  }
  pushHtml(optimized.slice(last));
  return out;
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const cdata = (s: string) => `<![CDATA[${s.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
/** JSON-LD seguro dentro de <script>. */
export const jsonLd = (o: unknown) => JSON.stringify(o).replace(/</g, "\\u003c");
