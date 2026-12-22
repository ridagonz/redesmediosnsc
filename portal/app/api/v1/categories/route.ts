import { api, json } from "@/lib/server/api";
import { saveCategory } from "@/lib/server/categories";
import { refreshSite } from "@/lib/server/refresh";
import { check } from "@/lib/server/result";
export const GET = api("articles:read", async (_r, { db }) => ({ items: check(await db.from("categories").select("*").order("position")) }));
export const POST = api("categories:write", async (req, { db }) => { const c = await saveCategory(db, await json(req)); refreshSite(); return Response.json(c, { status: 201 }); });
