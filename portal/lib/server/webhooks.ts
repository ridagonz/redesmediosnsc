import "server-only";
import { createHmac } from "node:crypto";
import { adminDb } from "@/lib/supabase/admin";
import { absolute } from "@/lib/env";
import { safeFetch } from "./safe-fetch";

export const EVENTS = { "article.published": "Noticia publicada", "article.updated": "Noticia publicada y luego editada", "article.unpublished": "Noticia retirada", "article.created": "Borrador creado" } as const;
const RETRY_MIN = [1, 5, 30, 120, 720];

/** Envía la cola. Firma: HMAC-SHA256 de "timestamp.cuerpo", para que n8n verifique origen y frescura. */
export async function dispatchWebhooks(limit = 20) {
  const db = adminDb();
  const { data: jobs, error } = await db.rpc("claim_deliveries", { lim: limit });
  if (error) throw new Error(error.message);
  let sent = 0;
  await Promise.all(((jobs ?? []) as { id: string; webhook_id: string; event: string; article_id: string | null; payload: { article: Record<string, unknown> }; attempts: number }[]).map(async (j) => {
    const { data: hook } = await db.from("webhooks").select("url,secret,active").eq("id", j.webhook_id).single();
    if (!hook?.active) { await db.from("webhook_deliveries").update({ status: "failed", error: "Webhook desactivado" }).eq("id", j.id); return; }
    // Las etiquetas se guardan después de la noticia: se leen al enviar
    const { data: t } = j.article_id ? await db.from("article_tags").select("tag:tags(name)").eq("article_id", j.article_id) : { data: null };
    const article = { ...j.payload.article, url: absolute(`/noticia/${j.payload.article.slug}`), ...(t ? { tags: t.map((x) => (x.tag as unknown as { name: string }).name) } : {}) };
    const body = JSON.stringify({ id: j.id, ...j.payload, article });
    const ts = Math.floor(Date.now() / 1000).toString();
    try {
      await safeFetch(hook.url, { method: "POST", body, maxBytes: 200_000, accept: "*/*", types: /.*/, timeout: 10_000,
        headers: { "Content-Type": "application/json", "X-NSC-Event": j.event, "X-NSC-Delivery": j.id, "X-NSC-Timestamp": ts, "X-NSC-Signature": `sha256=${createHmac("sha256", hook.secret).update(`${ts}.${body}`).digest("hex")}` } });
      await db.from("webhook_deliveries").update({ status: "ok", error: null }).eq("id", j.id);
      sent++;
    } catch (e) {
      const wait = RETRY_MIN[j.attempts - 1];
      await db.from("webhook_deliveries").update({ status: wait ? "pending" : "failed", error: e instanceof Error ? e.message.slice(0, 300) : "Error", next_attempt_at: new Date(Date.now() + (wait ?? 0) * 60_000).toISOString() }).eq("id", j.id);
    }
  }));
  return { taken: jobs?.length ?? 0, sent };
}
