// Servicios externos simulados para las pruebas: una fuente web, la IA y un receptor de webhooks.
import http from "node:http";
const PORT = 4555, hooks = [];
const TEXT = ["El concejo de Villa Ejemplo aprobó este martes un presupuesto de 120 millones de pesos para arreglar la biblioteca municipal.", "La concejal Marta Ficticia dijo: \"la biblioteca abrirá de nuevo en marzo con más horarios para los estudiantes\".", "La obra incluye techo, baños y una sala infantil. La veeduría ciudadana pidió publicar los contratos.", "Este texto es ficticio y existe solo para probar el importador del portal en un ambiente local."];
const page = (extra = "") => `<!doctype html><html><head><title>x</title><meta property="og:title" content="Concejo aprueba recursos para la biblioteca de Villa Ejemplo"><meta property="og:site_name" content="Diario Simulado"><meta property="article:published_time" content="2026-12-20T10:00:00-05:00">${extra}</head><body><article><h1>Concejo aprueba recursos</h1>${TEXT.map((t) => `<p>${t}</p>`).join("")}</article></body></html>`;
export const draft = { suficiente: true, motivo: "", hechos: [{ texto: "Se aprobaron 120 millones", estado: "confirmado", atribucion: "Concejo" }, { texto: "Faltan contratos por publicar", estado: "denuncia", atribucion: "Veeduría" }],
  titular: "Biblioteca de Villa Ejemplo tendrá arreglos por 120 millones", entradilla: "El concejo local dio luz verde a la obra.", cuerpo: [{ tipo: "parrafo", texto: "Los arreglos de la biblioteca ya tienen recursos, según Diario Simulado." }, { tipo: "subtitulo", texto: "¿Qué falta por saber?" }, { tipo: "parrafo", texto: "La obra costaría 999 millones según el alcalde Pedro Inventado." }],
  categoria: "colombia", departamento: "La Guajira", ciudad: "Riohacha", etiquetas: ["Biblioteca", "Concejo"], titulo_seo: "Arreglos en la biblioteca", descripcion_seo: "Recursos aprobados.", busqueda_imagen: "biblioteca", dudas: ["Confirmar la fecha de apertura"] };
http.createServer(async (req, res) => {
  let body = ""; for await (const c of req) body += c;
  const send = (s, t, b) => { res.writeHead(s, { "content-type": t }); res.end(b); };
  if (req.url === "/robots.txt") return send(200, "text/plain", "User-agent: *\nDisallow: /prohibido");
  if (req.url.startsWith("/noticia") || req.url.startsWith("/prohibido")) return send(200, "text/html; charset=utf-8", page());
  if (req.url.startsWith("/muro")) return send(200, "text/html", page('<script type="application/ld+json">{"@type":"NewsArticle","isAccessibleForFree":false}</script>'));
  if (req.url === "/ia/v1/messages" || req.url === "/ia/v1/messages?beta=true") return send(200, "application/json", JSON.stringify({ id: "m", type: "message", role: "assistant", model: "simulado", stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "text", text: JSON.stringify(draft) }] }));
  if (req.url === "/gancho") { hooks.push({ headers: req.headers, body }); return send(200, "application/json", "{}"); }
  if (req.url === "/ganchos") return send(200, "application/json", JSON.stringify(hooks));
  send(404, "text/plain", "no");
}).listen(PORT, "127.0.0.1", () => console.log(`Simulador en ${PORT}`));
