import { after } from "next/server";
import { api, json } from "@/lib/server/api";
import { API_COLS, loadOne, present, withCategory } from "@/lib/server/api-articles";
import { createArticle, parseInput, transition } from "@/lib/server/articles";
import { UserError } from "@/lib/server/auth";
import { refreshSite } from "@/lib/server/refresh";
import { check } from "@/lib/server/result";
import { dispatchWebhooks } from "@/lib/server/webhooks";
export const maxDuration = 60;

export const GET = api("articles:read", async (req, { db }) => {
  const p = new URL(req.url).searchParams;
  const limit = Math.min(Math.max(Number(p.get("limit")) || 20, 1), 100), offset = Math.max(Number(p.get("offset")) || 0, 0);
  const status = p.get("status"), q = p.get("q")?.replace(/[%,()\\*]/g, " ").trim(), since = p.get("updated_since"), cat = p.get("category");
  if (status && !["draft", "review", "scheduled", "published", "archived"].includes(status)) throw new UserError("status debe ser draft, review, scheduled, published o archived.");
  if (since && Number.isNaN(Date.parse(since))) throw new UserError("updated_since debe ser una fecha ISO 8601.");
  let s = db.from("articles").select(API_COLS, { count: "exact" }).is("deleted_at", null);
  if (status) s = s.eq("status", status);
  if (q) s = s.ilike("title", `%${q}%`);
  if (since) s = s.gte("updated_at", since);
  if (cat) s = s.eq("category_id", (await withCategory(db, { category: cat }) as { category_id: string }).category_id);
  const r = await s.order("updated_at", { ascending: false }).range(offset, offset + limit - 1);
  if (r.error?.code === "PGRST103") return { items: [], total: 0, limit, offset };
  return { items: (check(r) ?? []).map(present), total: r.count, limit, offset };
});

/** Crea un borrador. Con status "published" (y permiso) publica o programa en la misma llamada. */
export const POST = api("articles:write", async (req, { db, need }) => {
  const body = await json(req);
  const status = body.status ?? "review";
  if (!["draft", "review", "published"].includes(String(status))) throw new UserError('status debe ser "draft", "review" o "published".');
  if (status === "published") need("articles:publish");
  const input = parseInput(await withCategory(db, body));
  if (input.external_id) {
    const prev = check(await db.from("articles").select("id").eq("external_id", input.external_id).maybeSingle());
    if (prev) return Response.json({ ...(await loadOne(db, prev.id)), already_existed: true });
  }
  const { published_at, ...rest } = input;
  const saved = await createArticle(db, rest, status === "draft" ? "draft" : "review", { origin: "api" });
  if (status === "published") { await transition(db, saved.id, "publish", published_at); refreshSite(); }
  after(() => dispatchWebhooks().catch(console.error));
  return Response.json(await loadOne(db, saved.id), { status: 201 });
});
