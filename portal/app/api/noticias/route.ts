import { getCards } from "@/lib/queries";
import { DEPARTMENTS } from "@/lib/departments";
import { isUuid } from "@/lib/http";

/** Listado público para "Cargar más" y la actualización automática de portada. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const int = (k: string, d: number, max: number) => Math.min(Math.max(Math.trunc(Number(p.get(k) ?? d)) || 0, 0), max);
  const since = p.get("since"), dept = p.get("department"), tag = p.get("tag"), category = p.get("category");
  if ((since && Number.isNaN(Date.parse(since))) || (dept && !DEPARTMENTS.includes(dept)) || (tag && !isUuid(tag)) || (category && !isUuid(category)))
    return Response.json({ error: "Parámetros no válidos" }, { status: 400 });
  const r = await getCards({ limit: int("limit", 8, 24) || 8, offset: int("offset", 0, 5000), since: since ?? undefined, department: dept ?? undefined, tagId: tag ?? undefined, categoryId: category ?? undefined });
  return Response.json(r, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } });
}
