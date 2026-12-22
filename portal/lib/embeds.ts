export type Embed = { provider: "youtube" | "tiktok" | "instagram" | "facebook" | "x" | "file"; src: string; url: string; vertical: boolean };

/** Convierte un enlace público en el reproductor oficial de cada plataforma. null = enlace no soportado. */
export function parseEmbed(raw: string): Embed | null {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^(www|m|mobile)\./, "");
  const url = u.toString();

  if (host === "youtube.com" || host === "youtu.be" || host === "youtube-nocookie.com") {
    const short = u.pathname.match(/^\/shorts\/([\w-]{11})/);
    const id = short?.[1] ?? (host === "youtu.be" ? u.pathname.slice(1, 12) : u.searchParams.get("v") ?? u.pathname.match(/^\/(?:embed|live)\/([\w-]{11})/)?.[1]);
    return id && /^[\w-]{11}$/.test(id)
      ? { provider: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1`, url, vertical: Boolean(short) } : null;
  }
  if (host === "tiktok.com") {
    const id = u.pathname.match(/\/(?:video|photo)\/(\d{10,25})/)?.[1];
    return id ? { provider: "tiktok", src: `https://www.tiktok.com/player/v1/${id}?rel=0&description=0`, url, vertical: true } : null;
  }
  if (host === "instagram.com") {
    const m = u.pathname.match(/\/(p|reel|reels|tv)\/([\w-]+)/);
    return m ? { provider: "instagram", src: `https://www.instagram.com/${m[1] === "p" ? "p" : "reel"}/${m[2]}/embed/`, url, vertical: true } : null;
  }
  if (host === "facebook.com" || host === "fb.watch") {
    const video = /\/(videos|reel|watch|share\/[vr])\b/.test(u.pathname) || host === "fb.watch";
    const post = /\/(posts|photo|permalink)/.test(u.pathname) || u.searchParams.has("story_fbid") || /^\/share\/p\//.test(u.pathname);
    if (!video && !post) return null;
    return { provider: "facebook", src: `https://www.facebook.com/plugins/${video ? "video" : "post"}.php?href=${encodeURIComponent(url)}&show_text=${video ? "false" : "true"}`, url, vertical: /\/reel\b|\/share\/r/.test(u.pathname) };
  }
  if (host === "x.com" || host === "twitter.com") {
    const id = u.pathname.match(/\/status\/(\d+)/)?.[1];
    return id ? { provider: "x", src: `https://platform.twitter.com/embed/Tweet.html?id=${id}&lang=es`, url, vertical: false } : null;
  }
  if (/\.(mp4|webm|mov)$/i.test(u.pathname)) return { provider: "file", src: url, url, vertical: false };
  return null;
}
export const PROVIDER_LABEL: Record<Embed["provider"], string> = {
  youtube: "YouTube", tiktok: "TikTok", instagram: "Instagram", facebook: "Facebook", x: "X", file: "Video",
};
