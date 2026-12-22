// Sin "use client": lo usan páginas del servidor y componentes del navegador
export type Kind = "main" | "plain" | "danger" | "quiet";
export const inputCls = "mt-1 block w-full rounded-sm border border-black/45 bg-white px-3 py-2 text-[0.9375rem] font-normal disabled:bg-humo disabled:text-gris";
export const btn = (kind: Kind = "plain", small = false) =>
  `inline-flex items-center justify-center gap-2 rounded-sm font-semibold disabled:opacity-50 ${small ? "min-h-9 px-3 text-sm" : "min-h-11 px-4 text-[0.9375rem]"} ${
    { main: "bg-black text-white hover:bg-rojo-texto", plain: "border border-black/45 bg-white hover:border-black hover:bg-humo", danger: "border border-rojo-texto bg-white text-rojo-texto hover:bg-rojo-texto hover:text-white", quiet: "hover:bg-humo underline-offset-4 hover:underline" }[kind]}`;
