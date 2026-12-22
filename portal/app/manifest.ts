import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Noticias Sin Cuentos", short_name: "NSC", lang: "es-CO", start_url: "/", display: "standalone", background_color: "#ffffff", theme_color: "#000000", icons: [{ src: "/marca/logo-nsc.png", sizes: "512x512", type: "image/png" }] };
}
