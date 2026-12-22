import { after } from "next/server";
import { api } from "@/lib/server/api";
import { findId, loadOne } from "@/lib/server/api-articles";
import { transition } from "@/lib/server/articles";
import { UserError } from "@/lib/server/auth";
import { refreshSite } from "@/lib/server/refresh";
import { dispatchWebhooks } from "@/lib/server/webhooks";
/** Sin cuerpo publica ya; con {"at": "2026-12-24T06:00:00-05:00"} programa. */
export const POST = api<{ id: string }>("articles:publish", async (req, { db }, { id }) => {
  const at = ((await req.json().catch(() => null)) as { at?: unknown } | null)?.at;
  if (at !== undefined && (typeof at !== "string" || !/T.*(Z|[+-]\d\d:\d\d)$/.test(at) || Number.isNaN(Date.parse(at)))) throw new UserError("at debe ser una fecha ISO 8601 con zona horaria.");
  const ref = await findId(db, id);
  await transition(db, ref, "publish", at ? new Date(at as string).toISOString() : undefined);
  refreshSite();
  after(() => dispatchWebhooks().catch(console.error));
  return loadOne(db, ref);
});
