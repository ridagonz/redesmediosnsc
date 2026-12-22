import { z } from "zod";
import { api, json } from "@/lib/server/api";
import { UserError } from "@/lib/server/auth";
import { importImage, storeImage } from "@/lib/server/media";
import { RIGHTS_LABEL } from "@/lib/types";
export const maxDuration = 60;
const Info = z.object({ alt: z.string().trim().min(3).max(300), credit: z.string().trim().min(2).max(200), rights: z.enum(Object.keys(RIGHTS_LABEL) as [string, ...string[]]), source_url: z.string().max(2000).nullish() });
/** JSON con "url" o multipart con "file" (hasta 4 MB en Vercel). Crédito y tipo de derechos son obligatorios. */
export const POST = api("articles:write", async (req, { db }) => {
  const multi = req.headers.get("content-type")?.startsWith("multipart/form-data");
  const form = multi ? await req.formData() : null;
  const body = form ? Object.fromEntries(form) : await json(req);
  const p = Info.safeParse(body);
  if (!p.success) throw new UserError(`Faltan datos de la imagen: alt, credit y rights (${Object.keys(RIGHTS_LABEL).join(", ")}).`);
  const file = form?.get("file");
  const m = file instanceof File ? await storeImage(db, Buffer.from(await file.arrayBuffer()), file.name, p.data)
    : typeof body.url === "string" ? await importImage(db, body.url, p.data) : null;
  if (!m) throw new UserError("Envía url o file.");
  return Response.json({ id: m.id, url: m.url, width: m.width, height: m.height, alt: m.alt, credit: m.credit, rights: m.rights }, { status: 201 });
});
