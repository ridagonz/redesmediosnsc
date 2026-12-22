"use client";
import { useEffect, useRef, useState } from "react";
import type { Card } from "@/lib/types";
import { RowCard } from "./Cards";

type Res = { items: Card[]; total: number };

/** Listado cronológico: trae lo nuevo cada minuto y pagina con "Cargar más". */
export function Latest({ initial, total, step = 8, columns = 2, query = "", live = true, category = true }: {
  initial: Card[]; total: number; step?: number; columns?: 1 | 2; query?: string; live?: boolean; category?: boolean;
}) {
  const [items, setItems] = useState(initial);
  const [left, setLeft] = useState(total > initial.length);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const ref = useRef(items);
  useEffect(() => { ref.current = items; }, [items]);
  const get = async (p: string): Promise<Res> => {
    const r = await fetch(`/api/noticias?${p}${query ? `&${query}` : ""}`);
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  };
  const merge = (a: Card[], b: Card[]) => [...a, ...b.filter((x) => !a.some((y) => y.id === x.id))];

  useEffect(() => {
    if (!live) return;
    const poll = async () => {
      if (document.hidden || !ref.current[0]) return;
      try {
        const r = await get(`limit=10&since=${encodeURIComponent(ref.current[0].published_at)}`);
        if (r.items.length) setItems((now) => merge(r.items, now));
      } catch { /* se reintenta en el siguiente ciclo */ }
    };
    const t = setInterval(poll, 60_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, query]);

  const more = async () => {
    setState("loading");
    try {
      const r = await get(`limit=${step}&offset=${items.length}`);
      setItems((now) => merge(now, r.items));
      setLeft(items.length + r.items.length < r.total && r.items.length > 0);
      setState("idle");
    } catch { setState("error"); }
  };
  return (
    <div data-testid="ultimas">
      <div className={`grid gap-x-10 gap-y-7 ${columns === 2 ? "lg:grid-cols-2" : ""}`}>
        {items.map((a) => <RowCard key={a.id} a={a} category={category} summary={columns === 1} />)}
      </div>
      {left && (
        <button type="button" onClick={more} disabled={state === "loading"} className="mt-8 h-12 w-full border-2 border-black font-bold hover:bg-black hover:text-white disabled:opacity-60">
          {state === "loading" ? "Cargando…" : "Cargar más noticias"}
        </button>
      )}
      <p role="status" className="mt-2 text-sm text-rojo-texto">{state === "error" && "No pudimos cargar más noticias. Revisa tu conexión y vuelve a intentarlo."}</p>
    </div>
  );
}
