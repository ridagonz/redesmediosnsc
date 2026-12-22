export const TZ = "America/Bogota";
const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-CO", { timeZone: TZ, ...o });
const time = f({ hour: "numeric", minute: "2-digit", hour12: true });
const day = f({ day: "numeric", month: "long", year: "numeric" });
const short = f({ day: "numeric", month: "short" });
const key = new Intl.DateTimeFormat("en-CA", { timeZone: TZ });

const clean = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");
export const fmtTime = (d: string | Date) => clean(time.format(new Date(d)));
export const fmtDate = (d: string | Date) => clean(day.format(new Date(d)));
export const fmtDateTime = (d: string | Date) => `${fmtDate(d)}, ${fmtTime(d)}`;
export const dayKey = (d: string | Date) => key.format(new Date(d));
/** Hora si es de hoy; si no, día y mes. Estable entre servidor y navegador dentro del mismo día. */
export const fmtShort = (d: string | Date, now = new Date()) =>
  dayKey(d) === dayKey(now) ? fmtTime(d) : clean(short.format(new Date(d))).replace(".", "");

/** Colombia no usa horario de verano: -05:00 todo el año. */
export const toLocalInput = (iso: string | null) =>
  iso ? new Date(new Date(iso).getTime() - 5 * 3600_000).toISOString().slice(0, 16) : "";
export const fromLocalInput = (v: string) => (v ? new Date(`${v}:00-05:00`).toISOString() : null);

export const stripHtml = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
export const readingMinutes = (h: string) => Math.max(1, Math.round(stripHtml(h).split(" ").length / 220));
export const truncate = (s: string, n: number) =>
  s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, "")}…`;
export const plural = (n: number, one: string, many: string) => `${n.toLocaleString("es-CO")} ${n === 1 ? one : many}`;
