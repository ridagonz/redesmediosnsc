# Dashboard de seguimiento de redes · Red de noticias regionales

Next.js 16 (Vercel) + Supabase (login, permisos por cliente e informes mensuales).
Los datos de rendimiento entran hoy por **CSV de Meta Business Suite**; el esquema de Supabase ya está listo para conectar la API de Meta (o N8N) más adelante sin rehacer nada.

## Vistas

| Ruta | Qué muestra |
|---|---|
| `/` | Resumen de red: KPIs del mes vs mes anterior, evolución semanal de vistas por perfil, volumen de publicación, ranking por perfil, alertas de caída de frecuencia, top contenido |
| `/perfiles/[slug]` | Evolución mensual del perfil, frecuencia por red, vistas por formato, resumen oficial de Meta (capturas), informe del mes y top contenido |
| `/contenido` | Galería filtrable (mes, perfil, red, formato) y ordenable (vistas, alcance, interacciones, tasa, compartidos…). Clic = publicación original incrustada + métricas |
| `/engagement` | Composición de interacciones, mapa de calor día/hora, rendimiento por formato, tasa por perfil |
| `/comparativo` | Ranking entre perfiles por vistas y eficiencia |
| `/informes` | Informe mensual editable por perfil o red (qué se hizo, estrategia, hallazgos, próximos pasos) con hallazgos sugeridos automáticos y exportación a PDF |
| `/datos` | Cobertura de datos cargados y guía de actualización |

## Actualizar datos (3 pasos)

1. **Exportar** en Meta Business Suite > Estadísticas > Contenido: todas las páginas/cuentas, rango de fechas, CSV de *Publicaciones* (Facebook e Instagram) e *Historias*.
2. **Copiar** los CSV a `data/raw/` (sin renombrar: el nombre trae el periodo) y correr `npm run data`.
3. **Publicar**: `git commit` + `git push`. Vercel redepliega solo.

Recargar un periodo ya cargado no duplica: cada publicación se identifica por cuenta + ID y se conserva la versión con la fecha de corte más reciente.

## Agregar un perfil nuevo

Edita `data/profiles.json` (slug, nombre, portafolio, región, color y cuentas con su ID del CSV) y agrega la fila en Supabase `profiles` + `social_accounts` (mismo slug) para que funcionen permisos e informes.

## Accesos (Supabase)

- `app_users.role`: `admin` / `editor` (equipo: ve todo y edita informes) o `client` (+ `client_id`: solo ve sus perfiles e informes publicados).
- `client_profiles`: qué perfiles ve cada cliente.
- Un usuario que entra sin fila en `app_users` no ve ningún dato.

## Estructura

```
app/            páginas (App Router)
components/     gráficos, galería, editor de informe
lib/            carga de datos, agregaciones, acceso
importer/       build_dataset.py (CSV -> data/dataset.json) e import_meta_csv.py (CSV -> SQL para Supabase)
data/raw/       CSV originales · data/screenshots/ capturas · data/summaries.json cifras oficiales de capturas
supabase/       migraciones (esquema, RLS, RPC de ingesta)
```

## Variables de entorno (Vercel)

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```
Sin estas variables la app corre en modo local, sin login.
