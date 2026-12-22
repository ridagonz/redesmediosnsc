# API y conexión con n8n

Base: `https://tudominio.com/api/v1`. Respuestas en JSON; los errores tienen la forma `{ "error": "mensaje" }`.

## Autenticación

1. Panel > **Integraciones > Crear clave**. Se muestra una sola vez; en la base solo queda su huella SHA-256.
2. En n8n crea una credencial **Header Auth**: nombre `Authorization`, valor `Bearer nsc_...`.

| Permiso | Permite |
|---|---|
| `articles:read` | Consultar noticias y categorías |
| `articles:write` | Crear y editar borradores, importar enlaces, subir imágenes |
| `articles:publish` | Publicar, programar, retirar y eliminar |
| `categories:write` | Administrar categorías |

Recomendación: da a n8n solo lectura y escritura, y deja la publicación al editor.

## Endpoints

| Método y ruta | Permiso | Uso |
|---|---|---|
| `GET /health` | Cualquiera | Comprobar la clave y si la IA está activa |
| `GET /articles` | read | Filtros: `status`, `category`, `q`, `updated_since`, `limit` (máx. 100), `offset` |
| `GET /articles/{id}` | read | Una noticia |
| `POST /articles` | write | Crear. Por defecto queda en revisión |
| `PATCH /articles/{id}` | write | Editar solo los campos enviados. Si está al aire exige `publish` |
| `DELETE /articles/{id}` | publish | Enviar a la papelera |
| `POST /articles/{id}/publish` | publish | Publicar, o programar con `at` |
| `POST /articles/{id}/unpublish` | publish | Retirar a borrador |
| `POST /ingest` | write | Enlace o texto a borrador con IA |
| `POST /media` | write | Imagen por `url` o archivo |
| `GET /categories` | read | Listar |
| `POST /categories`, `PATCH`, `DELETE /categories/{id}` | categories:write | Administrar. Al eliminar una con noticias: `?reassign_to=id-o-slug` |

`{id}` acepta el identificador del portal o `external:TU_ID`.

### Crear un borrador

```json
{
  "title": "Titular de ejemplo",
  "subtitle": "Entradilla de ejemplo",
  "body_html": "<p>Primer párrafo.</p><h2>¿Qué sigue?</h2><p>Segundo párrafo.</p>",
  "category": "colombia",
  "department": "La Guajira",
  "city": "Riohacha",
  "tags": ["Ejemplo", "Prueba"],
  "sources": [{ "title": "Entidad de ejemplo", "url": "https://ejemplo.com/comunicado" }],
  "cover_media_id": null,
  "external_id": "hoja-fila-25",
  "status": "review"
}
```

- `external_id` evita duplicados: repetir la llamada devuelve la noticia existente con `already_existed: true`.
- `status`: `draft`, `review` o `published` (exige permiso). Con `published` y `published_at` futuro, queda programada.
- Otros campos: `slug`, `byline`, `cover_alt`, `cover_credit`, `gallery`, `video_url`, `video_vertical`, `corrections`, `is_breaking`, `breaking_until`, `is_sponsored`, `sponsor_name`, `seo_title`, `seo_description`.

### Programar

```json
{ "at": "2027-01-15T06:00:00-05:00" }
```

### Importar enlace o texto

```json
{ "url": "https://medio.com/noticia", "note": "Enfocar en La Guajira" }
```

```json
{ "text": "Texto del comunicado...", "source_name": "Alcaldía de ejemplo" }
```

| Respuesta | Significado |
|---|---|
| `201` | `article` en revisión, con `warnings` y `similar` |
| `409` | Ya existe algo parecido. Para crear igual: `"force": true` |
| `403` | El sitio no autoriza robots o es de suscripción |
| `422` | No hay texto suficiente. Envía `text` |
| `503` | IA sin configurar o sin cupo |

Puede tardar uno o dos minutos: sube el **Timeout** del nodo HTTP a 300000 ms.

### Subir una imagen autorizada

```json
{ "url": "https://ejemplo.com/foto.jpg", "alt": "Qué se ve", "credit": "Autor o entidad", "rights": "oficial" }
```

`rights`: `propia`, `cedida`, `licenciada`, `creative_commons`, `dominio_publico`, `oficial`. La respuesta trae `id`; úsalo como `cover_media_id`. Como archivo: multipart con `file`, hasta 4 MB.

## Webhooks de salida

Panel > **Integraciones > Crear webhook**. Eventos: `article.published`, `article.updated`, `article.unpublished`, `article.created`.

```json
{
  "id": "identificador-del-envio",
  "event": "article.published",
  "article": { "id": "...", "title": "...", "url": "https://tudominio.com/noticia/...", "tags": ["Ejemplo"] }
}
```

| Encabezado | Contenido |
|---|---|
| `X-NSC-Event` | Evento |
| `X-NSC-Delivery` | Id del envío. Úsalo para ignorar repetidos |
| `X-NSC-Timestamp` | Segundos Unix |
| `X-NSC-Signature` | `sha256=` + HMAC-SHA256 de `timestamp.cuerpo` con el secreto |

Si n8n no responde, reintenta tras 1, 5, 30, 120 y 720 minutos. El panel muestra los últimos envíos.

## Flujos incluidos

En `docs/n8n/`. Impórtalos con **Import from File** y asigna tu credencial.

| Archivo | Qué hace |
|---|---|
| `enlace-a-borrador.json` | Recibe `{ "url" }` o `{ "text" }` y crea el borrador |
| `aviso-publicacion.json` | Verifica la firma y entrega título y enlace listos para difundir |

No se probaron dentro de una instancia de n8n; sí se probaron los endpoints y la firma que usan. El segundo necesita `NODE_FUNCTION_ALLOW_BUILTIN=crypto` en n8n autoalojado y la opción **Raw Body** activa.

## Conexiones siguientes

| Canal | Cómo |
|---|---|
| Telegram | Telegram Trigger > `POST /ingest`. Y al revés: webhook > canal |
| WhatsApp | WhatsApp Business Cloud > `POST /ingest`. Requiere número y plantilla aprobada para difusión |
| Google Sheets | Fila nueva > `POST /articles` con la fila como `external_id` |
| RSS | RSS Trigger > `POST /ingest`. Pon un límite por día: cada enlace consume IA |
| Facebook e Instagram | Webhook > Graph API. Requiere app de Meta y token de la página |
| TikTok | Requiere app aprobada con Content Posting API |
