-- Perfiles iniciales de la red y sus cuentas por red social.
-- Para agregar un perfil nuevo: insertar en profiles + social_accounts (o desde /admin en la app).
insert into public.profiles (slug, display_name, portfolio_name, region, color, sort_order) values
  ('noticias-sin-cuentos',   'Noticias Sin Cuentos',   'La frontera Política', 'Nacional',      '#334155', 10),
  ('no-joda-barranquilla',   'No Joda Barranquilla',   'Actualidad de Barranquilla Sin Filtros', 'Atlántico',     '#0f766e', 20),
  ('bogota-sin-cuentos',     'Bogotá Sin Cuentos',     'Bogotá Sin Cuentos', 'Bogotá', '#7c3aed', 30),
  ('el-montanero',           'El Montañero',           'El Montañero', 'Antioquia',  '#2563eb', 40),
  ('el-santandereano',       'El Santandereano',       'El Santandereano', 'Santander', '#64748b', 50),
  ('monteria-sin-rodeos',    'Montería Sin Rodeos',    'MonteríaSinRodeos', 'Córdoba', '#dc2626', 60),
  ('el-acordeon-sin-filtro', 'El Acordeón Sin Filtro', 'Opinión sin filtro', 'Cesar',         '#ea580c', 70),
  ('agenda-bolivar',         'Agenda Bolívar',         'agendabolivar', 'Bolívar', '#a16207', 80),
  ('voz-costena',            'Voz Costeña',            'vozcostena', 'Caribe',     '#9333ea', 90)
on conflict (slug) do nothing;

-- Facebook para todos
insert into public.social_accounts (profile_id, platform, name)
select id, 'facebook', display_name from public.profiles
on conflict (profile_id, platform) do nothing;

-- Instagram solo donde aplica
insert into public.social_accounts (profile_id, platform, name)
select id, 'instagram', display_name from public.profiles
where slug in ('noticias-sin-cuentos','no-joda-barranquilla','el-montanero','monteria-sin-rodeos','el-acordeon-sin-filtro','agenda-bolivar')
on conflict (profile_id, platform) do nothing;


-- IDs reales tomados de los CSV de Meta Business Suite (dic 2026)
update public.social_accounts a set external_id = v.ext, username = coalesce(v.usr, a.username)
from (values
  ('noticias-sin-cuentos','facebook','61590604568166',null),
  ('bogota-sin-cuentos','facebook','61590589629288',null),
  ('monteria-sin-rodeos','facebook','61590861327552',null),
  ('no-joda-barranquilla','facebook','61590451576408',null),
  ('el-montanero','facebook','61593492637161',null),
  ('el-santandereano','facebook','61594539865308',null),
  ('el-acordeon-sin-filtro','facebook','61590949103665',null),
  ('agenda-bolivar','facebook','61590679535492',null),
  ('voz-costena','facebook','61590444736344',null),
  ('noticias-sin-cuentos','instagram','17841425758173977','noticiassincuentos'),
  ('agenda-bolivar','instagram','17841422381334946','agendabolivar'),
  ('monteria-sin-rodeos','instagram','17841424591620500','monteriasinrodeos'),
  ('no-joda-barranquilla','instagram','17841426683166300','nojodabarranquillaa'),
  ('el-acordeon-sin-filtro','instagram','17841424377060356','elacordeonsinfiltro'),
  ('el-montanero','instagram','17841436986896540','elmontaneroco')
) as v(slug, platform, ext, usr)
join public.profiles p on p.slug = v.slug
where a.profile_id = p.id and a.platform = v.platform::public.platform_t;
