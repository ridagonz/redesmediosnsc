import type { Ad, Placement } from "@/lib/types";
import { getAds, getSettings } from "@/lib/queries";
import { AdSense } from "./AdSense";

/** Sin campaña activa no devuelve nada: no deja hueco ni etiqueta. */
export async function AdSlot({ placement, index = 0, className = "" }: { placement: Placement; index?: number; className?: string }) {
  const [ads, { tracking }] = await Promise.all([getAds(), getSettings()]);
  const list = ads.filter((a) => a.placement === placement && (a.kind === "image" || /^ca-pub-\d+$/.test(tracking.adsense_client)));
  if (!list.length || (placement === "between_blocks" && index >= Math.max(list.length, 2))) return null;
  // Varias campañas en el mismo espacio se turnan cada minuto, con la regeneración de la página
  const ad: Ad = list[(Math.floor(Date.now() / 60_000) + index) % list.length];
  return (
    <aside aria-label="Publicidad" className={`no-imprimir flex flex-col items-center gap-1 ${className}`} data-testid={`pauta-${placement}`}>
      <span className="text-xs text-gris">Publicidad</span>
      {ad.kind === "adsense" ? (
        <AdSense client={tracking.adsense_client} slot={ad.adsense_slot!} />
      ) : (
        <a href={`/api/pauta/${ad.id}`} target="_blank" rel="sponsored noopener nofollow" className="block max-w-full">
          <picture>
            {ad.mobile_image_url && <source media="(max-width: 640px)" srcSet={ad.mobile_image_url} />}
            {/* eslint-disable-next-line @next/next/no-img-element -- los anunciantes entregan piezas ya optimizadas, incluso GIF */}
            <img src={ad.image_url!} alt={ad.name} width={ad.image_width ?? undefined} height={ad.image_height ?? undefined} loading={placement === "top" ? "eager" : "lazy"} className="h-auto max-w-full" />
          </picture>
        </a>
      )}
    </aside>
  );
}
