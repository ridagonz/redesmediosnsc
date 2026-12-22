"use client";
import { btn, inputCls as input } from "./estilos";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import type { Result } from "@/lib/server/result";
import { STATUS_LABEL, type Status } from "@/lib/types";

type Btn = React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: "main" | "plain" | "danger" | "quiet"; small?: boolean };
export const Button = ({ kind = "plain", small, className = "", type = "button", ...p }: Btn) => <button type={type} className={`${btn(kind, small)} ${className}`} {...p} />;

export function Field({ label, hint, children, className = "" }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return <label className={`block text-sm font-semibold ${className}`}>{label}{children}{hint && <span className="mt-1 block text-[0.8125rem] font-normal leading-snug text-gris">{hint}</span>}</label>;
}
export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`${input} ${p.className ?? ""}`} />;
export const Textarea = (p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={`${input} ${p.className ?? ""}`} />;
export const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={`${input} min-h-10 ${p.className ?? ""}`} />;
export function Check({ label, hint, ...p }: React.InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; hint?: string }) {
  return <label className="flex items-start gap-2.5 text-[0.9375rem] font-semibold leading-snug"><input type="checkbox" {...p} className="mt-0.5 size-[1.125rem] shrink-0 accent-rojo-texto" /><span>{label}{hint && <span className="block text-[0.8125rem] font-normal text-gris">{hint}</span>}</span></label>;
}

export const Panel = ({ title, actions, children, className = "" }: { title?: string; actions?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`rounded-sm border border-linea bg-white p-4 sm:p-5 ${className}`}>{(title || actions) && <div className="mb-4 flex flex-wrap items-center justify-between gap-3">{title && <h2 className="text-lg font-extrabold">{title}</h2>}{actions}</div>}{children}</section>
);
const TONE: Record<Status, string> = { published: "bg-verde text-white", scheduled: "bg-black text-white", review: "bg-ambar text-white", draft: "bg-humo text-tinta ring-1 ring-black/25 ring-inset", archived: "bg-humo text-gris ring-1 ring-black/15 ring-inset" };
export const StatusBadge = ({ s }: { s: Status }) => <span className={`inline-block rounded-sm px-2 py-0.5 text-[0.8125rem] font-semibold ${TONE[s]}`}>{STATUS_LABEL[s]}</span>;

// ---------- Avisos ----------
type Toast = { id: number; text: string; bad?: boolean };
const Ctx = createContext<(text: string, bad?: boolean) => void>(() => {});
export const useToast = () => useContext(Ctx);
export function Toaster({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((text: string, bad?: boolean) => {
    const id = Date.now() + Math.random();
    setList((l) => [...l.slice(-2), { id, text, bad }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), bad ? 9000 : 4500);
  }, []);
  return <Ctx.Provider value={push}>{children}
    <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-3 z-[100] flex flex-col items-end gap-2">{list.map((t) => (
      <div key={t.id} role={t.bad ? "alert" : "status"} className={`pointer-events-auto flex max-w-md items-start gap-3 border-l-8 px-4 py-3 text-[0.9375rem] font-semibold shadow-lg ${t.bad ? "border-rojo bg-white text-rojo-texto ring-1 ring-linea" : "border-rojo bg-black text-white"}`}>
        <span>{t.text}</span><button aria-label="Cerrar aviso" onClick={() => setList((l) => l.filter((x) => x.id !== t.id))}><X size={16} /></button></div>))}</div>
  </Ctx.Provider>;
}
/** Ejecuta una acción del servidor, avisa el resultado y refresca la pantalla. */
export function useAct() {
  const [busy, start] = useTransition();
  const toast = useToast(), router = useRouter();
  const act = useCallback(<T,>(fn: () => Promise<Result<T>>, done?: string | null, then?: (data: T) => void) => {
    start(async () => {
      let r: Result<T>;
      try { r = await fn(); } catch { toast("No hubo respuesta del servidor. Revisa tu conexión: el cambio no se guardó.", true); return; }
      if (!r.ok) { toast(r.error, true); return; }
      if (done) toast(done);
      then?.(r.data);
      router.refresh();
    });
  }, [router, toast]);
  return { act, busy };
}

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}
      className={`m-auto max-h-[90dvh] w-[calc(100vw-1.5rem)] overflow-y-auto rounded-sm bg-white p-0 backdrop:bg-black/60 ${wide ? "max-w-5xl" : "max-w-lg"}`}>
      <div className="p-5"><div className="mb-4 flex items-center justify-between gap-4"><h2 id={id} className="text-xl font-extrabold">{title}</h2><button type="button" aria-label="Cerrar" onClick={onClose} className="grid size-10 place-items-center hover:bg-humo"><X /></button></div>{children}</div>
    </dialog>
  );
}
/** Confirmación con el verbo exacto en el botón. */
export function ConfirmButton({ label, title, text, onConfirm, small = true, kind = "danger", busy }: { label: string; title: string; text: string; onConfirm: () => void; small?: boolean; kind?: Btn["kind"]; busy?: boolean }) {
  const [open, setOpen] = useState(false);
  return <><Button kind={kind} small={small} disabled={busy} onClick={() => setOpen(true)}>{label}</Button>
    {open && <Modal title={title} onClose={() => setOpen(false)}><p className="leading-snug">{text}</p><div className="mt-5 flex justify-end gap-2"><Button onClick={() => setOpen(false)}>Cancelar</Button><Button kind="danger" onClick={() => { setOpen(false); onConfirm(); }}>{label}</Button></div></Modal>}</>;
}
/** Muestra una clave una única vez. */
export function SecretBox({ title, value, note, onClose }: { title: string; value: string; note: string; onClose: () => void }) {
  const toast = useToast();
  return <Modal title={title} onClose={onClose}><p className="leading-snug">{note}</p><code className="mt-4 block select-all break-all bg-humo p-3 text-sm" data-testid="secreto">{value}</code>
    <div className="mt-5 flex justify-end gap-2"><Button onClick={async () => { try { await navigator.clipboard.writeText(value); toast("Copiado"); } catch { toast("Selecciona el texto y cópialo manualmente.", true); } }}>Copiar</Button><Button kind="main" onClick={onClose}>Ya la guardé</Button></div></Modal>;
}
