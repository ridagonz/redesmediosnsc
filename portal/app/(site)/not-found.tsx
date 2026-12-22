import Link from "next/link";
export default function NotFound() {
  return <div className="contenedor py-20"><h1 className="titular max-w-[18ch] text-[2.6rem] md:text-[4rem]">Esta página no existe o cambió de dirección</h1>
    <p className="mt-5 max-w-prose text-lg">Busca la noticia por tema o vuelve a la portada.</p>
    <div className="mt-7 flex flex-wrap gap-3 font-bold"><Link href="/" className="bg-black px-6 py-3.5 text-white hover:bg-rojo hover:text-black">Ir a la portada</Link><Link href="/buscar" className="border-2 border-black px-6 py-3">Buscar noticias</Link></div></div>;
}
