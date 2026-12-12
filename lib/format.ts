import type { Format, Platform } from "./types";

export const FORMAT_LABEL: Record<Format, string> = {
  image: "Imagen",
  video: "Video",
  reel: "Reel",
  carousel: "Carrusel",
  story: "Historia",
  text: "Texto",
  link: "Enlace",
  live: "En vivo",
  other: "Otro",
};

export const PLATFORM_LABEL: Record<Platform, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
};

export const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const MONTHS_LONG = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
export const DOW = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export function monthLabel(m: string, long = false) {
  const [y, mm] = m.split("-").map(Number);
  return `${(long ? MONTHS_LONG : MONTHS)[mm - 1]} ${y}`;
}

export function n(v: number | null | undefined) {
  if (v == null || Number.isNaN(v)) return "–";
  const a = Math.abs(v);
  if (a >= 1_000_000) return (v / 1_000_000).toLocaleString("es-CO", { maximumFractionDigits: 1 }) + " M";
  if (a >= 10_000) return (v / 1_000).toLocaleString("es-CO", { maximumFractionDigits: 1 }) + " mil";
  return Math.round(v).toLocaleString("es-CO");
}

export function full(v: number | null | undefined) {
  if (v == null) return "–";
  return Math.round(v).toLocaleString("es-CO");
}

export function pct(v: number | null | undefined, digits = 1) {
  if (v == null || !Number.isFinite(v)) return "–";
  return (v * 100).toLocaleString("es-CO", { maximumFractionDigits: digits }) + " %";
}

export function delta(cur: number, prev: number): number | null {
  if (!prev) return null;
  return (cur - prev) / prev;
}

export function dateLabel(iso: string) {
  const d = iso.slice(0, 10);
  const [y, m, day] = d.split("-").map(Number);
  return `${day} ${MONTHS[m - 1]} ${y} · ${iso.slice(11, 16)}`;
}
