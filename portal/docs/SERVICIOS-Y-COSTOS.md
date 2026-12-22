# Servicios externos y costos

Valores en dólares, de referencia a diciembre de 2026 y sin impuestos. Confírmalos en la página de cada proveedor antes de contratar.

| Servicio | Para qué | Costo | Obligatorio |
|---|---|---|---|
| Supabase | Base de datos, cuentas, archivos | Gratis: 500 MB de base y 1 GB de archivos, máximo 2 proyectos activos, se pausa tras 1 semana sin uso. Pro: desde 25 al mes | Sí. Pro para lanzar |
| Vercel | Alojamiento | El plan Hobby es solo para uso personal no comercial. Un medio que vende pauta necesita Pro: alrededor de 20 al mes por persona que despliega | Sí. Pro para lanzar |
| Dominio | Dirección | Ya lo tienes | Sí |
| Anthropic | Redacción desde enlaces | Por uso: 4 por millón de tokens de entrada y 20 de salida con el modelo por defecto | Solo para esa función |
| n8n | Automatizaciones | Según tu instancia | No |
| Google Analytics, GTM, Search Console | Medición | Gratis | Recomendado |
| AdSense | Pauta de Google | Gratis, con aprobación | No |
| Meta (oEmbed) | Leer publicaciones de Facebook e Instagram | Gratis, con revisión de la app | No |

## Estimación mensual

| Escenario | Supabase | Vercel | IA | Total aproximado |
|---|---|---|---|---|
| Pruebas internas | 0 | 0 | 1 a 3 | 1 a 3 |
| Lanzamiento, 5 notas diarias con IA | 25 | 20 | 10 a 20 | 55 a 65 |
| Crecimiento, 20 notas diarias con IA | 25 y tráfico adicional | 20 y tráfico adicional | 40 a 80 | 85 a 125 o más |

La IA se calcula a unos 0,07 a 0,13 por borrador (cerca de 6.000 tokens de entrada y 2.000 a 5.000 de salida). Es un cálculo por tarifa, no una medición con consumo real.

## Qué hace subir la cuenta

- **Más proyectos en la misma organización Pro de Supabase**: cada uno adicional suma cerca de 10 al mes. Tres proyectos cuestan unos 45; el portal en su propia organización, 25 ([fuente](https://supabase.com/docs/guides/platform/billing-faq)).
- **Video propio**: es lo que más pesa en almacenamiento y tráfico. Prefiere YouTube, TikTok, Instagram o Facebook.
- **Optimización de imágenes** de Vercel: crece con la cantidad de fotos distintas.
- **RSS automático sin límite** hacia `/ingest`: cada enlace consume IA.

Activa alertas y topes de gasto en Vercel, Supabase y el proveedor de IA.
