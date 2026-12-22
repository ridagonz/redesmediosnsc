import { getSettings } from "@/lib/queries";
export const revalidate = 300;
export async function GET() {
  const id = (await getSettings()).tracking.adsense_client.match(/^ca-(pub-\d+)$/)?.[1];
  return id ? new Response(`google.com, ${id}, DIRECT, f08c47fec0942fa0\n`, { headers: { "Content-Type": "text/plain" } }) : new Response("No configurado", { status: 404 });
}
