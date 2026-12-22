import { after } from "next/server";
import { z } from "zod";
import { api, json } from "@/lib/server/api";
import { loadOne } from "@/lib/server/api-articles";
import { UserError } from "@/lib/server/auth";
import { importNews } from "@/lib/import/pipeline";
import { dispatchWebhooks } from "@/lib/server/webhooks";
export const maxDuration = 300;
const Body = z.object({ url: z.string().max(2000).optional(), text: z.string().max(40_000).optional(), source_name: z.string().max(200).optional(), note: z.string().max(500).optional(), force: z.boolean().optional() });
/** Enlace o texto -> borrador en revisión. 409 si ya existe algo parecido. */
export const POST = api("articles:write", async (req, { db }) => {
  const p = Body.safeParse(await json(req));
  if (!p.success) throw new UserError("Envía url o text (cadenas).");
  const r = await importNews(db, p.data, { origin: "api" });
  if (r.status === "duplicate") return Response.json({ error: r.reason, similar: r.similar }, { status: 409 });
  after(() => dispatchWebhooks().catch(console.error));
  return Response.json({ article: await loadOne(db, r.article.id), warnings: r.warnings, similar: r.similar }, { status: 201 });
});
