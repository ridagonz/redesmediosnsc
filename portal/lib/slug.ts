const STOP = new Set("a al ante con de del desde e el en entre la las lo los o para por que se su sus un una y".split(" "));

export const slugify = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** Dirección corta para noticias: sin palabras vacías y cortada en palabra completa. */
export function articleSlug(title: string, max = 80) {
  const words = slugify(title).split("-").filter(Boolean);
  const useful = words.filter((w) => !STOP.has(w));
  let out = "";
  for (const w of useful.length >= 3 ? useful : words) {
    if (out && out.length + w.length + 1 > max) break;
    out = out ? `${out}-${w}` : w.slice(0, max);
  }
  return out || "noticia";
}
