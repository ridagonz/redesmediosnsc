import { api } from "@/lib/server/api";
import { aiConfig } from "@/lib/import/ai";
export const GET = api(null, async (_r, { has }) => ({ ok: true, time: new Date().toISOString(), ai: aiConfig().ready, scopes: (["articles:read", "articles:write", "articles:publish", "categories:write"] as const).filter(has) }));
