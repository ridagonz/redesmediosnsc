import { after } from "next/server";
import { api, json } from "@/lib/server/api";
import { findId, loadOne, withCategory } from "@/lib/server/api-articles";
import { parseInput, transition, updateArticle } from "@/lib/server/articles";
import { refreshSite } from "@/lib/server/refresh";
import { check } from "@/lib/server/result";
import { dispatchWebhooks } from "@/lib/server/webhooks";
type P = { id: string };
export const maxDuration = 60;

export const GET = api<P>("articles:read", async (_r, { db }, { id }) => loadOne(db, await findId(db, id)));

/** Editar algo que ya está al aire exige permiso de publicación. */
export const PATCH = api<P>("articles:write", async (req, { db, need }, { id }) => {
  const ref = await findId(db, id);
  const cur = check(await db.from("articles").select("status").eq("id", ref).single())!;
  const live = cur.status === "published" || cur.status === "scheduled";
  const { published_at, ...input } = parseInput(await withCategory(db, await json(req)));
  if (live || published_at !== undefined) need("articles:publish");
  await updateArticle(db, ref, { ...input, ...(published_at && live ? { published_at } : {}) });
  refreshSite();
  after(() => dispatchWebhooks().catch(console.error));
  return loadOne(db, ref);
});
export const DELETE = api<P>("articles:publish", async (_r, { db }, { id }) => {
  const a = await transition(db, await findId(db, id), "trash");
  refreshSite();
  after(() => dispatchWebhooks().catch(console.error));
  return { id: a.id, trashed: true };
});
