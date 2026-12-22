import { getCards, getSettings } from "@/lib/queries";
import { rss } from "@/lib/rss";
import { xml } from "@/lib/http";
export const revalidate = 300;
export async function GET() {
  const [{ items }, { site }] = await Promise.all([getCards({ limit: 40 }), getSettings()]);
  return xml(rss(site.name, site.description, "/rss.xml", "/", items.filter((i) => !i.is_demo)));
}
