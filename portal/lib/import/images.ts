import "server-only";
import { safeFetch } from "@/lib/server/safe-fetch";
import { UserError } from "@/lib/server/auth";

export type FreeImage = { id: string; title: string; thumb: string; url: string; page: string; author: string; license: string; credit: string };
const LIC: Record<string, string> = { by: "CC BY", "by-sa": "CC BY-SA", cc0: "CC0", pdm: "Dominio público" };

/** Openverse (WordPress.org): solo licencias que permiten uso comercial y modificación. */
export async function searchFreeImages(q: string): Promise<FreeImage[]> {
  const r = await safeFetch(`https://api.openverse.org/v1/images/?page_size=12&license=by,by-sa,cc0,pdm&mature=false&q=${encodeURIComponent(q.slice(0, 100))}`, { maxBytes: 2_000_000, accept: "application/json", types: /json/ })
    .catch(() => { throw new UserError("El buscador de imágenes libres no respondió. Intenta más tarde o sube una foto propia.", 502); });
  const j = JSON.parse(r.buffer.toString("utf8")) as { results?: Record<string, string | null>[] };
  return (j.results ?? []).filter((x) => x.url && x.license && x.license in LIC).map((x) => {
    const license = `${LIC[x.license!]}${x.license_version && !["cc0", "pdm"].includes(x.license!) ? ` ${x.license_version}` : ""}`, author = x.creator || "Autor no identificado";
    return { id: x.id!, title: x.title ?? "", thumb: x.thumbnail ?? x.url!, url: x.url!, page: x.foreign_landing_url ?? x.url!, author, license, credit: `${author} / ${license}` };
  });
}
