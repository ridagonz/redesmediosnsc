"use client";
import { useState } from "react";
import { FORMAT_LABEL, PLATFORM_LABEL, dateLabel, n, pct } from "@/lib/format";
import type { Format, Platform } from "@/lib/types";

export interface CardPost {
  id: string;
  platform: Platform;
  f: Format;
  t: string;
  c: string;
  u: string | null;
  v: number;
  r: number;
  re: number;
  cm: number;
  s: number;
  sv: number;
  ck: number;
  rp: number;
  nv: number;
  engagement: number;
  er: number;
  aw: number | null;
  th?: string;
  profileName: string;
  profileColor: string;
}

/** URL del embed oficial (no requiere token). Historias no son embebibles. */
export function embedUrl(p: { platform: Platform; f: Format; u: string | null }) {
  if (!p.u) return null;
  if (p.platform === "instagram") {
    const m = p.u.match(/instagram\.com\/(p|reel|tv)\/([^/?#]+)/);
    if (!m) return null;
    return `https://www.instagram.com/${m[1]}/${m[2]}/embed/captioned/`;
  }
  if (p.platform === "facebook") {
    const isVideo = p.f === "reel" || p.f === "video" || /\/(reel|videos)\//.test(p.u);
    const kind = isVideo ? "video" : "post";
    return `https://www.facebook.com/plugins/${kind}.php?href=${encodeURIComponent(p.u)}&show_text=true&width=500`;
  }
  return null;
}

export default function PostCard({ p, rank }: { p: CardPost; rank?: number }) {
  const [open, setOpen] = useState(false);
  const embed = embedUrl(p);
  const isVideo = p.f === "reel" || p.f === "video";
  return (
    <div className="post">
      <button className="thumb" onClick={() => setOpen(true)} style={{ background: p.th ? "#0f172a" : p.profileColor }} title="Ver publicación">
        {p.th ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.th} alt="" loading="lazy" />
        ) : (
          <div className="ph">
            <span />
            <p>{p.c || "(sin texto)"}</p>
            <span className="play">{isVideo ? "▶ " : ""}Clic para ver la publicación</span>
          </div>
        )}
        <div className="tags">
          <span className={`badge ${p.platform === "facebook" ? "fb" : "ig"}`}>{PLATFORM_LABEL[p.platform]}</span>
          <span className="badge">{FORMAT_LABEL[p.f]}</span>
        </div>
        {rank != null && <span className="rank">#{rank}</span>}
      </button>
      <div className="meta">
        <div className="small">
          <span className="dot" style={{ background: p.profileColor }} />
          <b>{p.profileName}</b> <span className="muted">· {dateLabel(p.t)}</span>
        </div>
        <div className="stats">
          <div><b>{n(p.v)}</b><span>Vistas</span></div>
          <div><b>{n(p.r)}</b><span>Alcance</span></div>
          <div><b>{n(p.engagement)}</b><span>Interacc.</span></div>
          <div><b>{n(p.re)}</b><span>{p.platform === "facebook" ? "Reacciones" : "Me gusta"}</span></div>
          <div><b>{n(p.cm)}</b><span>Coment.</span></div>
          <div><b>{n(p.s)}</b><span>Compart.</span></div>
        </div>
      </div>
      {open && (
        <div className="modal-bg" onClick={() => setOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="embed">
              {embed ? (
                <iframe src={embed} loading="lazy" allow="encrypted-media; picture-in-picture" title="Publicación" />
              ) : (
                <div className="muted" style={{ alignSelf: "center", textAlign: "center", maxWidth: 320 }}>
                  {p.f === "story"
                    ? "Las historias expiran a las 24 h y Meta no permite incrustarlas. Sube una captura para verla aquí."
                    : "Esta publicación no tiene vista previa incrustable."}
                </div>
              )}
            </div>
            <div className="side-info">
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <h2>{p.profileName}</h2>
                <button className="btn ghost" onClick={() => setOpen(false)}>Cerrar</button>
              </div>
              <div className="small muted">{PLATFORM_LABEL[p.platform]} · {FORMAT_LABEL[p.f]} · {dateLabel(p.t)}</div>
              <table className="t small">
                <tbody>
                  <tr><td>Visualizaciones</td><td>{p.v.toLocaleString("es-CO")}</td></tr>
                  <tr><td>Alcance</td><td>{p.r.toLocaleString("es-CO")}</td></tr>
                  <tr><td>{p.platform === "facebook" ? "Reacciones" : "Me gusta"}</td><td>{p.re.toLocaleString("es-CO")}</td></tr>
                  <tr><td>Comentarios</td><td>{p.cm.toLocaleString("es-CO")}</td></tr>
                  <tr><td>Compartidos</td><td>{p.s.toLocaleString("es-CO")}</td></tr>
                  {p.platform === "instagram" && <tr><td>Guardados</td><td>{p.sv.toLocaleString("es-CO")}</td></tr>}
                  {p.platform === "facebook" && <tr><td>Clics</td><td>{p.ck.toLocaleString("es-CO")}</td></tr>}
                  {p.f === "story" && <tr><td>Respuestas</td><td>{p.rp.toLocaleString("es-CO")}</td></tr>}
                  {p.f === "story" && <tr><td>Navegación</td><td>{p.nv.toLocaleString("es-CO")}</td></tr>}
                  {p.aw != null && <tr><td>Prom. reproducido</td><td>{(p.aw / 1000).toFixed(1)} s</td></tr>}
                  <tr><td>Tasa de interacción</td><td>{pct(p.er, 2)}</td></tr>
                </tbody>
              </table>
              <p className="small" style={{ whiteSpace: "pre-wrap", margin: 0 }}>{p.c}</p>
              {p.u && (
                <a className="btn primary" href={p.u} target="_blank" rel="noreferrer">
                  Abrir en {PLATFORM_LABEL[p.platform]}
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
