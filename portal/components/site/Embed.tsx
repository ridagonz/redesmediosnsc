"use client";
import Image from "next/image";
import { useState } from "react";
import { Play } from "lucide-react";
import { parseEmbed, PROVIDER_LABEL } from "@/lib/embeds";

/** Reproductor oficial que solo se carga al presionar: la página no paga el peso de terceros. */
export function Embed({ url, poster, title, vertical, fill = false }: { url: string; poster?: string | null; title: string; vertical?: boolean; fill?: boolean }) {
  const [on, setOn] = useState(false);
  const e = parseEmbed(url);
  if (!e) return null;
  const tall = vertical ?? e.vertical;
  const box = fill ? "relative w-full aspect-[9/16] bg-black" : tall ? "relative mx-auto w-full max-w-[22rem] aspect-[9/16] bg-black" : "relative w-full aspect-video bg-black";
  if (e.provider === "file") {
    return <div className={box}><video controls playsInline preload={poster ? "none" : "metadata"} poster={poster ?? undefined} src={e.src} className="absolute inset-0 size-full object-contain" aria-label={title} /></div>;
  }
  return (
    <div className={box}>
      {on ? (
        <iframe src={e.src} title={title} className="absolute inset-0 size-full" allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      ) : (
        <button type="button" onClick={() => setOn(true)} className="group absolute inset-0 size-full text-white">
          {poster && <Image src={poster} alt="" fill sizes="(max-width: 760px) 100vw, 720px" className="object-cover" />}
          <span className="absolute inset-0 grid place-content-center justify-items-center gap-3">
            <span className="grid size-16 place-items-center bg-rojo text-black group-hover:bg-white"><Play size={28} fill="currentColor" aria-hidden /></span>
            <span className="bg-black px-3 py-1.5 text-sm font-semibold">Ver en {PROVIDER_LABEL[e.provider]}</span>
          </span>
        </button>
      )}
    </div>
  );
}
