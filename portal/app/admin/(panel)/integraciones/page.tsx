import { Integrations, type DeliveryRow, type HookRow, type KeyRow } from "@/components/admin/Integrations";
import { PageTitle } from "@/components/admin/PageTitle";
import { SITE_URL } from "@/lib/env";
import { SCOPES } from "@/lib/server/api";
import { requirePage } from "@/lib/server/auth";
import { check } from "@/lib/server/result";
import { EVENTS } from "@/lib/server/webhooks";
import { userDb } from "@/lib/supabase/server";
export const metadata = { title: "Integraciones" };
export default async function IntegrationsPage() {
  await requirePage("admin"); const db = await userDb();
  const [k, w, d] = await Promise.all([db.from("api_keys").select("id,name,prefix,scopes,last_used_at,created_at").order("created_at"), db.from("webhooks").select("id,name,url,events,created_at").order("created_at"), db.from("webhook_deliveries").select("id,event,status,attempts,error,created_at,webhook:webhooks(name),payload").order("created_at", { ascending: false }).limit(20)]);
  return <><PageTitle title="Integraciones" text="Conecta n8n y otras herramientas. La guía completa está en docs/API-N8N.md." /><Integrations base={`${SITE_URL}/api/v1`} keys={(check(k) ?? []) as KeyRow[]} hooks={(check(w) ?? []) as HookRow[]} deliveries={(check(d) ?? []) as unknown as DeliveryRow[]} scopes={Object.entries(SCOPES)} events={Object.entries(EVENTS)} /></>;
}
