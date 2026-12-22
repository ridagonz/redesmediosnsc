import "server-only";
import { revalidatePath } from "next/cache";
/** Regenera el sitio público completo: cualquier noticia puede aparecer en portada, sección, etiqueta, RSS y sitemap. */
export const refreshSite = () => revalidatePath("/", "layout");
