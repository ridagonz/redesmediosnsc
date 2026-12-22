"use client";
import { useEffect, useRef } from "react";
declare global { interface Window { adsbygoogle?: unknown[] } }

export function AdSense({ client, slot }: { client: string; slot: string }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    if (!document.getElementById("adsense-js")) {
      const s = document.createElement("script");
      s.id = "adsense-js"; s.async = true; s.crossOrigin = "anonymous";
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
      document.head.append(s);
    }
    (window.adsbygoogle = window.adsbygoogle ?? []).push({});
  }, [client]);
  return <ins className="adsbygoogle" style={{ display: "block", width: "100%", minWidth: 250 }} data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />;
}
