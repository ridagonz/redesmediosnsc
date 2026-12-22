"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="contenedor py-20"><h1 className="titular max-w-[20ch] text-[2.4rem] md:text-[3.4rem]">No pudimos cargar esta página</h1><p className="mt-5 text-lg">El servicio de noticias no respondió. Vuelve a intentarlo en unos segundos.</p><button onClick={reset} className="mt-7 bg-black px-6 py-3.5 font-bold text-white">Volver a intentar</button></div>;
}
