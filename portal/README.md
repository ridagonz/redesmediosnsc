# Portal Noticias Sin Cuentos

Portal de noticias con panel propio. Next.js 16, TypeScript, Tailwind 4, Supabase y Vercel. Es un proyecto independiente del dashboard de redes que vive en la raíz del repositorio.

| Documento | Para qué |
|---|---|
| [INSTALACION.md](docs/INSTALACION.md) | Ponerlo en línea, variables, IA, copias de seguridad |
| [MANUAL-ADMINISTRACION.md](docs/MANUAL-ADMINISTRACION.md) | Uso diario de la redacción |
| [API-N8N.md](docs/API-N8N.md) | API REST, webhooks y ejemplos |
| [DOMINIO.md](docs/DOMINIO.md) | Conectar el dominio sin tocar el correo |
| [SERVICIOS-Y-COSTOS.md](docs/SERVICIOS-Y-COSTOS.md) | Servicios externos y costos |

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Desarrollo en `localhost:3000` |
| `npm run build` | Compila. Necesita las variables y la base de datos ya migrada, porque la portada se genera al compilar |
| `npm run crear-admin -- correo "Nombre"` | Crea la primera cuenta de administrador |
| `npm run demo` | Carga 30 noticias de demostración |
| `npm run respaldo` | Descarga tablas y archivos a `respaldos/` |
| `npm test` | Pruebas unitarias |
| `npm run test:integracion` | Permisos, API, webhooks, importador, pauta y SEO contra Supabase local |
| `npm run test:e2e` | Recorrido en navegador del sitio y el panel |

## Pruebas de integración y de navegador

Solo corren contra Supabase local (`npx supabase start`, requiere Docker), con las noticias de demostración y la cuenta `admin@nsc.test` / `clave-local-123`.

```bash
ADMIN_PASSWORD=clave-local-123 npm run crear-admin -- admin@nsc.test "Ana Prueba" && npm run demo && npm run build
```

En una terminal, los servicios simulados (fuente web, IA y receptor de webhooks):

```bash
node tests/simulador.mjs
```

En otra, el portal apuntando a ellos:

```bash
ALLOW_PRIVATE_FETCH=1 AI_API_KEY=simulada AI_BASE_URL=http://127.0.0.1:4555/ia npm start
```

Las pruebas de integración leen las variables de `.env.local`:

```bash
set -a; . ./.env.local; set +a; npm run test:integracion && npm run test:e2e
```

## Estructura

| Carpeta | Contenido |
|---|---|
| `app/(site)` | Sitio público |
| `app/admin` | Panel |
| `app/api/v1` | API para n8n |
| `lib/import` | Lectura de enlaces, redacción con IA y verificación contra la fuente |
| `supabase/migrations` | Esquema, permisos y contenido base |
| `demo` | Imágenes y videos de demostración |
