import { after } from "next/server";
import { api } from "@/lib/server/api";
import { findId, loadOne } from "@/lib/server/api-articles";
import { transition } from "@/lib/server/articles";
import { refreshSite } from "@/lib/server/refresh";
import { dispatchWebhooks } from "@/lib/server/webhooks";
export const POST = api<{ id: string }>("articles:publish", async (_r, { db }, { id }) => {
  const ref = await findId(db, id);
  await transition(db, ref, "draft");
  refreshSite();
  after(() => dispatchWebhooks().catch(console.error));
  return loadOne(db, ref);
});
