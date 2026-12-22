# Conectar el dominio

Se cambian solo dos registros. **No cambies los servidores de nombres (nameservers)**: ahí es donde se suele perder el correo.

## 1. Antes de tocar nada

Guarda una captura completa de la zona DNS. Estos registros **no se tocan**, porque son del correo:

| Tipo | Ejemplos |
|---|---|
| MX | Todos |
| TXT | SPF (`v=spf1`), `_dmarc`, `...._domainkey`, verificaciones |
| CNAME / A | `mail`, `autodiscover`, `autoconfig`, `webmail`, `selector1._domainkey` |

Si `mail` es un CNAME hacia la raíz del dominio, o un MX apunta a la raíz, cámbialo primero para que apunte a la IP actual del servidor de correo. De lo contrario el correo seguiría a la web.

## 2. Agregar en Vercel

1. Proyecto del portal > **Settings > Domains** > agrega `tudominio.com` y `www.tudominio.com`.
2. Elige la principal. Recomendación: `tudominio.com`, con `www` en redirección permanente (308) hacia ella.
3. Vercel muestra los valores exactos para cada una. Usa esos, no los de otra guía.

## 3. Cambiar en tu proveedor de DNS

| Nombre | Tipo | Valor | Acción |
|---|---|---|---|
| `@` | A | El que muestre Vercel | Reemplaza el A actual de la raíz |
| `www` | CNAME | El que muestre Vercel | Reemplaza el `www` actual |

- Si hay un registro **AAAA** en `@` o `www`, elimínalo: enviaría parte del tráfico al servidor anterior.
- Si existe un registro **CAA**, debe permitir `letsencrypt.org`.
- En Cloudflare, deja estos dos registros en **DNS only**.
- Baja el TTL a 300 unas horas antes, para poder revertir rápido.

## 4. Certificado y verificación

El certificado SSL se emite y renueva solo cuando el DNS resuelve. Comprueba:

```bash
dig +short A tudominio.com; dig +short CNAME www.tudominio.com; dig +short MX tudominio.com
```

```bash
curl -sIL http://www.tudominio.com | grep -iE "^HTTP|^location"
```

El segundo debe terminar en `https://tudominio.com` con código 200. Envía y recibe un correo de prueba.

## 5. Ajustes finales

1. `NEXT_PUBLIC_SITE_URL=https://tudominio.com` en Vercel y **vuelve a desplegar**.
2. Actualiza `app_url` en Supabase ([INSTALACION.md](INSTALACION.md), punto 5).
3. Agrega la propiedad en Search Console y envía los sitemaps.

## Si algo falla

Devuelve `@` y `www` a los valores de la captura. El correo no se ve afectado porque sus registros no cambiaron.
