import { AdManager, type AdRow } from "@/components/admin/AdManager";
import { PageTitle } from "@/components/admin/PageTitle";
import { requirePage } from "@/lib/server/auth";
import { check } from "@/lib/server/result";
import { userDb } from "@/lib/supabase/server";
export const metadata = { title: "Pauta" };
export default async function Ads() {
  await requirePage("admin");
  return <><PageTitle title="Pauta" text="Los espacios sin campaña vigente no aparecen en el sitio. Si hay varias en el mismo espacio, se alternan." /><AdManager items={(check(await (await userDb()).from("ads").select("*").order("created_at", { ascending: false })) ?? []) as AdRow[]} /></>;
}
