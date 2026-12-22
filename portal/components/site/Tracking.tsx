"use client";
import Script from "next/script";
import Link from "next/link";
import { useEffect, useState } from "react";

const KEY = "nsc-cookies";
type W = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void };

/** GTM / GA4 con Consent Mode v2: todo negado hasta que la persona acepte. */
export function Tracking({ ga4, gtm, ads }: { ga4: string; gtm: string; ads: boolean }) {
  const okGa = /^G-[A-Z0-9]{4,15}$/.test(ga4), okGtm = /^GTM-[A-Z0-9]{4,12}$/.test(gtm);
  const [ask, setAsk] = useState(false);
  useEffect(() => { if ((okGa || okGtm || ads) && !localStorage.getItem(KEY)) setAsk(true); }, [okGa, okGtm, ads]);
  if (!okGa && !okGtm && !ads) return null;
  const answer = (v: "granted" | "denied") => {
    localStorage.setItem(KEY, v); setAsk(false);
    (window as W).gtag?.("consent", "update", { ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v });
  };
  return (
    <>
      <Script id="consentimiento" strategy="afterInteractive">{`
window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};
var c='denied';try{c=localStorage.getItem('${KEY}')==='granted'?'granted':'denied'}catch(e){}
gtag('consent','default',{ad_storage:c,ad_user_data:c,ad_personalization:c,analytics_storage:c,wait_for_update:500});
${okGa ? `gtag('js',new Date());gtag('config','${ga4}');var g=document.createElement('script');g.async=true;g.src='https://www.googletagmanager.com/gtag/js?id=${ga4}';document.head.appendChild(g);` : ""}
${okGtm ? `dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});var t=document.createElement('script');t.async=true;t.src='https://www.googletagmanager.com/gtm.js?id=${gtm}';document.head.appendChild(t);` : ""}
      `}</Script>
      {ask && (
        <div role="region" aria-label="Aviso de cookies" className="en-negro fixed inset-x-0 bottom-0 z-40 border-t-8 border-rojo bg-black text-white">
          <div className="contenedor flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between">
            <p className="max-w-[70ch] text-[0.9375rem] leading-snug">Usamos cookies de analítica y publicidad para saber qué se lee y sostener el medio. Tú decides. <Link href="/politica-de-privacidad" className="underline underline-offset-4">Política de privacidad</Link></p>
            <div className="flex shrink-0 gap-2">
              <button onClick={() => answer("denied")} className="h-11 border-2 border-white px-5 font-bold">Rechazar</button>
              <button onClick={() => answer("granted")} className="h-11 bg-white px-5 font-bold text-black">Aceptar</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
