-- Categorías, bloques de portada, ajustes y páginas institucionales iniciales
insert into public.categories (name, slug, kind, position, description) values
 ('Colombia','colombia','normal',10,'Noticias de Colombia: lo que pasa en el país, explicado sin cuentos.'),
 ('Política','politica','normal',20,'Congreso, Gobierno, elecciones y decisiones públicas en Colombia.'),
 ('Economía','economia','normal',30,'Empresas, empleo, impuestos y bolsillo de los colombianos.'),
 ('Bogotá','bogota','normal',40,'Movilidad, seguridad y vida diaria en la capital.'),
 ('Regiones','regiones','regions',50,'Noticias de los departamentos y ciudades de Colombia.'),
 ('Internacional','internacional','normal',60,'Los hechos del mundo que importan en Colombia.'),
 ('Deportes','deportes','normal',70,'Fútbol, ciclismo y deportistas colombianos.'),
 ('Entretenimiento','entretenimiento','normal',80,'Música, cine, televisión y cultura.'),
 ('Tecnología','tecnologia','normal',90,'Innovación, redes y vida digital.'),
 ('Opinión','opinion','normal',100,'Columnas y análisis. Reflejan la posición de quien firma.'),
 ('Videos','videos','video',110,'Las noticias en video de Noticias Sin Cuentos.');

insert into public.home_blocks (type, title, category_id, layout, position)
select v.type, v.title, c.id, v.layout, v.pos from (values
 ('latest','Últimas noticias',null,'grid',10),
 ('most_read','Lo más leído',null,'grid',20),
 ('category','Política','politica','lead_four',30),
 ('category','Colombia','colombia','grid',40),
 ('category','Economía','economia','columns',50),
 ('regions','Regiones',null,'grid',60),
 ('videos','Noticias en video',null,'media',70),
 ('category','Internacional','internacional','feature',80),
 ('category','Entretenimiento','entretenimiento','media',90),
 ('category','Deportes','deportes','media',100),
 ('social','Síguenos en redes sociales',null,'grid',110)
) as v(type,title,slug,layout,pos) left join public.categories c on c.slug = v.slug;

insert into public.settings (key, is_public, value) values
 ('site', true, '{"name":"Noticias Sin Cuentos","description":"Noticias de Colombia y el mundo: política, economía, regiones, seguridad y entretenimiento, contadas claro y sin cuentos.","contact_email":"","address":"","ticker_enabled":true}'),
 ('social', true, '{"facebook":"https://www.facebook.com/profile.php?id=61590604568166","instagram":"https://www.instagram.com/noticiassincuentos/","tiktok":"","whatsapp":"","x":"","youtube":""}'),
 ('tracking', true, '{"ga4":"","gtm":"","search_console":"","adsense_client":""}');

insert into public.pages (slug, title, position, form_kind, meta_description, body_html) values
 ('quienes-somos','Quiénes somos',10,null,'Conoce a Noticias Sin Cuentos, medio digital colombiano.',
  '<p>Noticias Sin Cuentos es un medio de comunicación digital colombiano. Informamos sobre la actualidad nacional, la política, la economía, la sociedad, la seguridad, el entretenimiento y los hechos internacionales que importan en Colombia.</p><h2>Cómo contamos las noticias</h2><p>Vamos al grano: qué pasó, dónde, quiénes están involucrados y qué falta por saber. Separamos los hechos confirmados de las denuncias, las opiniones y las investigaciones en curso.</p><h2>Dónde encontrarnos</h2><p>Publicamos en este portal y en nuestras cuentas oficiales de Facebook, Instagram y TikTok.</p>'),
 ('equipo-editorial','Equipo editorial',20,null,'Las personas que hacen Noticias Sin Cuentos.',
  '<p>Estas son las personas responsables de la información que publicamos. Para hablar con la redacción, usa la página de contacto.</p>'),
 ('politica-editorial','Política editorial',30,null,'Principios que guían el trabajo periodístico de Noticias Sin Cuentos.',
  '<h2>Verificación</h2><p>Ninguna noticia se publica sin la revisión de un editor. Citamos la fuente original y enlazamos los documentos y publicaciones que sustentan la información.</p><h2>Hechos, denuncias y opinión</h2><p>Presentamos como hecho solo lo confirmado. Las denuncias se atribuyen a quien las hace, las investigaciones en curso se identifican como tales y toda persona se presume inocente hasta que haya una decisión judicial en firme. Las columnas se publican en la sección Opinión.</p><h2>Uso de inteligencia artificial</h2><p>Usamos herramientas de inteligencia artificial para preparar borradores a partir de fuentes identificadas. Un editor revisa, corrige y aprueba cada texto antes de publicarlo.</p><h2>Contenido patrocinado</h2><p>La publicidad y los contenidos pagados se identifican de forma visible y no condicionan nuestras decisiones editoriales.</p><h2>Imágenes</h2><p>Publicamos fotografías propias, cedidas, licenciadas o de uso permitido, con su crédito.</p>'),
 ('politica-de-correcciones','Política de correcciones',40,null,'Cómo corregimos los errores en Noticias Sin Cuentos.',
  '<p>Si nos equivocamos, lo corregimos y lo decimos. Cada corrección de fondo queda registrada al final de la noticia con su fecha y la explicación del cambio.</p><h2>Cómo reportar un error</h2><p>Escríbenos desde la página de contacto con el enlace de la noticia, el dato que consideras equivocado y, si la tienes, la fuente que lo demuestra.</p><h2>Rectificación</h2><p>Atendemos las solicitudes de rectificación conforme al artículo 20 de la Constitución Política de Colombia.</p>'),
 ('contacto','Contacto',50,'contacto','Escríbele a la redacción de Noticias Sin Cuentos.','<p>Escríbenos para contactar a la redacción, reportar un error o solicitar una rectificación.</p>'),
 ('pauta-con-nosotros','Pauta con nosotros',60,'pauta','Anuncia tu marca en Noticias Sin Cuentos.','<p>Llega a la audiencia de Noticias Sin Cuentos con banners, contenido patrocinado y campañas en nuestras redes sociales. Cuéntanos qué quieres lograr y te enviamos una propuesta.</p>'),
 ('envianos-una-noticia','Envíanos una noticia',70,'noticia','Comparte una noticia o denuncia con nuestra redacción.','<p>¿Fuiste testigo de un hecho o tienes información que debería conocerse? Cuéntanos qué pasó, dónde y cuándo. La redacción verifica cada reporte antes de publicarlo.</p>'),
 ('politica-de-privacidad','Política de privacidad',80,null,'Cómo tratamos la información de quienes visitan el portal.',
  '<p><strong>Texto base pendiente de revisión jurídica.</strong></p><h2>Qué información recogemos</h2><p>Los datos que envías en los formularios (nombre, correo, teléfono y mensaje) y estadísticas de lectura agregadas. Para contar lecturas usamos un identificador cifrado que cambia cada día y no permite reconocer a una persona.</p><h2>Cookies</h2><p>Las herramientas de analítica y publicidad de Google solo usan cookies si las aceptas en el aviso del sitio.</p><h2>Contenido de terceros</h2><p>Los videos de YouTube, TikTok, Instagram y Facebook se cargan cuando presionas reproducir y aplican las políticas de cada plataforma.</p>'),
 ('tratamiento-de-datos-personales','Tratamiento de datos personales',90,null,'Política de tratamiento de datos personales, Ley 1581 de 2012.',
  '<p><strong>Texto base pendiente de revisión jurídica. Completar razón social, NIT y domicilio del responsable.</strong></p><h2>Marco legal</h2><p>Tratamos los datos personales conforme a la Ley 1581 de 2012 y sus decretos reglamentarios.</p><h2>Finalidades</h2><p>Responder mensajes, gestionar solicitudes comerciales y verificar información enviada a la redacción.</p><h2>Tus derechos</h2><p>Puedes conocer, actualizar, rectificar y suprimir tus datos, y revocar la autorización, a través de la página de contacto. También puedes presentar quejas ante la Superintendencia de Industria y Comercio.</p>'),
 ('terminos-y-condiciones','Términos y condiciones',100,null,'Condiciones de uso del portal.',
  '<p><strong>Texto base pendiente de revisión jurídica.</strong></p><h2>Uso del contenido</h2><p>Los textos, imágenes y videos propios de Noticias Sin Cuentos pueden citarse con mención de la fuente y enlace a la noticia. La reproducción total requiere autorización.</p><h2>Enlaces externos</h2><p>Enlazamos fuentes y sitios de terceros con fines informativos y no respondemos por su contenido.</p>');
