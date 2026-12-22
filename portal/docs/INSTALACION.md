# Instalación

Tiempo de configuración repartido en cuatro servicios: Supabase, Vercel, tu proveedor de DNS y, si usarás IA, Anthropic.

## 1. Base de datos en Supabase

1. Crea una **organización nueva** en plan Pro solo para el portal y, dentro, un proyecto nuevo (no uses el del dashboard). El plan se cobra por organización: así los proyectos gratuitos que ya tengas siguen gratis. Región sugerida: `us-east-1`. Guarda la contraseña de la base de datos.
2. Desde la carpeta `portal`, instala dependencias y aplica las migraciones:

```bash
npm ci
```

```bash
npx supabase login
```

```bash
npx supabase link --project-ref TU_REFERENCIA
```

```bash
npx supabase db push
```

3. En **Authentication > Sign In / Providers**, desactiva el registro de usuarios nuevos. Aunque quedara activo, una cuenta sin perfil creado por un administrador no entra al panel.
4. En **Project Settings > API Keys** copia la URL, la clave publicable y la clave secreta.

Las migraciones crean las tablas, los permisos por rol, el almacenamiento, las categorías, los bloques de portada y los textos base de las páginas institucionales.

## 2. Variables

Copia `.env.example` como `.env.local` para trabajar en tu equipo. Las mismas variables van en Vercel.

| Variable | Obligatoria | Dónde se obtiene |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Sí | Tu dominio con `https://`, sin barra final |
| `NEXT_PUBLIC_SUPABASE_URL` | Sí | Supabase > API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sí | Supabase > API Keys |
| `SUPABASE_SECRET_KEY` | Sí | Supabase > API Keys. Solo servidor |
| `CRON_SECRET` | Sí | Genera una con `openssl rand -hex 32` |
| `HASH_SALT` | Sí | Genera otra distinta |
| `AI_API_KEY` | Para crear desde un enlace | Consola del proveedor de IA |
| `AI_PROVIDER`, `AI_MODEL`, `AI_BASE_URL` | No | Ver sección Inteligencia artificial |
| `META_OEMBED_TOKEN` | No | App de Meta con permiso oEmbed aprobado |

Solo las variables que empiezan por `NEXT_PUBLIC_` llegan al navegador. Nunca le pongas ese prefijo a una clave secreta.

## 3. Primer administrador y contenido de demostración

Con `.env.local` apuntando al proyecto nuevo:

```bash
npm run crear-admin -- correo@tudominio.com "Nombre Apellido"
```

El comando muestra una contraseña temporal. Cámbiala en **Mi cuenta**.

```bash
npm run demo
```

Las noticias de demostración hablan del propio portal, están marcadas y Google no las indexa. Se borran con un botón en el Resumen del panel.

## 4. Vercel

1. **Add New > Project** e importa el repositorio `redesmediosnsc`. Será un segundo proyecto: no modifiques el del dashboard.
2. En **Root Directory** elige `portal`. El resto queda por defecto.
3. Agrega las variables del punto 2 y despliega. La base de datos debe estar migrada **antes**, porque la portada se genera al compilar.
4. En **Settings > Git**, elige como rama de producción la que contenga el portal.

## 5. Tareas programadas

La base de datos revisa cada minuto si hay algo por publicar. Para que también avise al sitio y entregue los webhooks, ejecuta esto **una vez** en Supabase > SQL Editor, con tu dominio y el mismo `CRON_SECRET` de Vercel:

```sql
insert into private.app_config (key, value) values
  ('app_url', 'https://tudominio.com'),
  ('cron_secret', 'EL_MISMO_CRON_SECRET')
on conflict (key) do update set value = excluded.value;
```

Usa la dirección final, no una que redirija: si `www` es la principal, escribe `https://www.tudominio.com`.

Sin este paso, una noticia programada igual aparece a su hora, con hasta un minuto de diferencia, pero los webhooks de programadas no salen hasta la siguiente acción en el panel.

## 6. Inteligencia artificial

Funciona al definir `AI_API_KEY`. Sin clave, el panel lo indica y el resto opera normal.

| Opción | Configuración |
|---|---|
| Anthropic (por defecto) | `AI_PROVIDER=anthropic` y `AI_API_KEY`. Modelo por defecto `claude-opus-5-6`, que requiere retención de datos de 30 días en la cuenta |
| Otro proveedor compatible con Chat Completions | `AI_PROVIDER=openai`, `AI_API_KEY`, `AI_MODEL` y, si aplica, `AI_BASE_URL`. Debe admitir salidas con esquema JSON |

Define un tope de gasto mensual en la consola del proveedor.

## 7. Medición y buscadores

En el panel, **Ajustes > Medición**: Google Analytics 4, Tag Manager, código de Search Console y AdSense. Si usas GTM, configura GA4 dentro de GTM y deja vacío el campo de GA4, para no contar doble. El portal aplica Consent Mode: la medición con cookies espera la autorización del visitante.

Después de conectar el dominio:

1. En Search Console, agrega la propiedad y envía `/sitemap.xml` y `/news-sitemap.xml`.
2. Comprueba una noticia real en la prueba de resultados enriquecidos de Google.
3. Google News y Discover no tienen un registro que garantice aparición: dependen de contenido propio, autoría visible, fotos de 1200 px o más y constancia.

## 8. Copias de seguridad

| Nivel | Cómo |
|---|---|
| Automática | El plan Pro de Supabase hace copias diarias y permite restaurarlas desde el panel. No incluyen los archivos de Storage |
| Propia | `npm run respaldo` guarda todas las tablas en JSON y los archivos de Multimedia en `respaldos/`. Prográmalo semanalmente |
| Por noticia | El historial del editor permite volver a cualquier versión |

El respaldo propio es una copia de datos, no un restaurador automático: las tablas se reinsertan en el orden en que aparecen en `scripts/respaldo.mjs`. Contiene datos personales de los formularios; guárdalo en un lugar privado.

## Lista antes del lanzamiento

- [ ] Eliminar la demostración desde el Resumen.
- [ ] Completar razón social, NIT, correo y dirección en las páginas legales, y hacerlas revisar por un abogado (Ley 1581 de 2012).
- [ ] Agregar TikTok y WhatsApp en Ajustes.
- [ ] Crear cuentas individuales con el rol justo.
- [ ] Publicar al menos cinco noticias reales con foto y crédito.
- [ ] Ajustes > Estado de los servicios sin pendientes que te afecten.
