"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

interface R {
  id: string | null;
  month: string;
  profile_id: string | null;
  what_was_done: string;
  strategy: string;
  findings: string;
  next_steps: string;
  status: "draft" | "published";
}

const FIELDS: { key: keyof R; label: string; hint: string }[] = [
  { key: "what_was_done", label: "Qué se hizo en el mes", hint: "Campañas, coberturas, volumen y formatos publicados, cambios operativos…" },
  { key: "strategy", label: "Estrategia", hint: "Objetivo del mes, pilares de contenido, frecuencia, formatos priorizados…" },
  { key: "findings", label: "Hallazgos", hint: "Qué funcionó y qué no, con datos. Usa los hallazgos sugeridos como base." },
  { key: "next_steps", label: "Próximos pasos", hint: "Acciones concretas, responsables y fechas." },
];

export default function ReportEditor({
  initial,
  storageKey,
  canEdit,
  suggested,
  remote,
}: {
  initial: R;
  storageKey: string;
  canEdit: boolean;
  suggested: string;
  remote: boolean;
}) {
  const [r, setR] = useState<R>(initial);
  const [msg, setMsg] = useState<string>("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (remote) return;
    const saved = localStorage.getItem(storageKey);
    if (saved) setR({ ...initial, ...JSON.parse(saved) });
    else setR(initial);
  }, [storageKey, remote, initial]);

  async function save(status?: R["status"]) {
    const next = { ...r, status: status ?? r.status };
    setBusy(true);
    setMsg("");
    try {
      if (!remote) {
        localStorage.setItem(storageKey, JSON.stringify(next));
        setR(next);
        setMsg("Guardado en este navegador (modo local).");
        return;
      }
      const sb = supabaseBrowser()!;
      const row = {
        month: `${next.month}-01`,
        profile_id: next.profile_id,
        what_was_done: next.what_was_done,
        strategy: next.strategy,
        findings: next.findings,
        next_steps: next.next_steps,
        status: next.status,
      };
      const res = next.id
        ? await sb.from("monthly_reports").update(row).eq("id", next.id).select("id").single()
        : await sb.from("monthly_reports").insert(row).select("id").single();
      if (res.error) throw res.error;
      setR({ ...next, id: res.data.id });
      setMsg(next.status === "published" ? "Publicado: visible para el cliente." : "Borrador guardado.");
    } catch (e) {
      setMsg("No se pudo guardar: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="report grid">
      {canEdit && suggested && (
        <div className="card no-print">
          <div className="ch">
            <h2>Hallazgos sugeridos a partir de los datos</h2>
            <button className="btn" onClick={() => setR({ ...r, findings: (r.findings ? r.findings + "\n\n" : "") + suggested })}>
              Insertar en Hallazgos
            </button>
          </div>
          <p className="pre small muted" style={{ margin: 0 }}>{suggested}</p>
        </div>
      )}
      {FIELDS.map((fl) => (
        <div className="card field" key={fl.key}>
          <h2>{fl.label}</h2>
          {canEdit ? (
            <textarea
              value={String(r[fl.key] ?? "")}
              placeholder={fl.hint}
              onChange={(e) => setR({ ...r, [fl.key]: e.target.value })}
            />
          ) : (
            <p className="pre">{String(r[fl.key] || "–")}</p>
          )}
        </div>
      ))}
      <div className="no-print" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {canEdit && (
          <>
            <button className="btn" disabled={busy} onClick={() => save("draft")}>Guardar borrador</button>
            <button className="btn primary" disabled={busy} onClick={() => save("published")}>
              {r.status === "published" ? "Actualizar publicado" : "Publicar para el cliente"}
            </button>
          </>
        )}
        <button className="btn ghost" onClick={() => window.print()}>Exportar a PDF</button>
        <span className="small muted">{msg || (r.status === "published" ? "Estado: publicado" : "Estado: borrador")}</span>
      </div>
    </div>
  );
}
