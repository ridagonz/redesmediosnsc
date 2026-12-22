"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { BrandIcon, type Brand } from "@/components/BrandIcon";

const targets = (url: string, title: string): { name: Brand; label: string; href: string }[] => {
  const u = encodeURIComponent(url), t = encodeURIComponent(title);
  return [
    { name: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${t}%20${u}` },
    { name: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { name: "x", label: "X", href: `https://x.com/intent/tweet?text=${t}&url=${u}` },
    { name: "telegram", label: "Telegram", href: `https://t.me/share/url?url=${u}&text=${t}` },
  ];
};

function CopyLink({ url, className }: { url: string; className: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={className} onClick={async () => {
      try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2500); }
      catch { window.prompt("Copia el enlace:", url); }
    }}>
      {done ? <Check size={18} aria-hidden /> : <Link2 size={18} aria-hidden />}
      <span aria-live="polite">{done ? "Enlace copiado" : "Copiar enlace"}</span>
    </button>
  );
}

export function ShareBar({ url, title }: { url: string; title: string }) {
  const base = "inline-flex h-11 items-center justify-center gap-2 border border-linea px-3.5 text-sm font-semibold hover:border-black hover:bg-black hover:text-white";
  return (
    <div className="no-imprimir flex flex-wrap gap-2" aria-label="Compartir esta noticia" role="group">
      {targets(url, title).map((t) => (
        <a key={t.name} href={t.href} target="_blank" rel="noopener" className={t.name === "whatsapp" ? `${base} !border-black bg-black text-white hover:bg-rojo hover:!text-black` : base} aria-label={`Compartir en ${t.label}`}>
          <BrandIcon name={t.name} />{t.name === "whatsapp" && "WhatsApp"}
        </a>
      ))}
      <CopyLink url={url} className={base} />
    </div>
  );
}

/** Botón del encabezado: comparte la página que se está viendo. */
export function ShareButton({ className }: { className: string }) {
  const [page, setPage] = useState<{ url: string; title: string } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!page) return;
    const close = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setPage(null); };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, [page]);
  return (
    <div className="relative" ref={box}>
      <button type="button" aria-expanded={Boolean(page)} aria-label="Compartir" className={className} onClick={async () => {
        const data = { url: location.href, title: document.title };
        if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share(data); } catch { /* cancelado */ } return; }
        setPage(page ? null : data);
      }}><Share2 size={18} aria-hidden /><span className="hidden lg:inline">Compartir</span></button>
      {page && (
        <div className="absolute right-0 top-full z-50 mt-2 flex w-56 flex-col border-b-[8px] border-rojo bg-white p-2 text-black shadow-lg">
          {targets(page.url, page.title).map((t) => (
            <a key={t.name} href={t.href} target="_blank" rel="noopener" className="flex items-center gap-3 px-3 py-2.5 text-sm font-semibold hover:bg-humo"><BrandIcon name={t.name} />{t.label}</a>
          ))}
          <CopyLink url={page.url} className="flex items-center gap-3 px-3 py-2.5 text-sm font-semibold hover:bg-humo" />
        </div>
      )}
    </div>
  );
}
