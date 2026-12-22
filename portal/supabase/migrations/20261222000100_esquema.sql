-- =====================================================================
-- Portal Noticias Sin Cuentos · Esquema base
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm  with schema extensions;

create schema if not exists private;
revoke all on schema private from public;

create type public.user_role      as enum ('admin', 'editor', 'redactor');
create type public.article_status as enum ('draft', 'review', 'scheduled', 'published', 'archived');

-- Búsqueda en español sin tildes
create text search configuration public.es (copy = pg_catalog.spanish);
alter text search configuration public.es
  alter mapping for hword, hword_part, word with extensions.unaccent, pg_catalog.spanish_stem;

-- ---------- Equipo ----------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null check (length(full_name) between 2 and 120),
  role        public.user_role not null default 'redactor',
  position    text,                       -- cargo visible en "Equipo editorial"
  bio         text,
  show_public boolean not null default false,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------- Categorías y etiquetas ----------
create table public.categories (
  id           uuid primary key default gen_random_uuid(),
  name         text not null unique check (length(name) between 2 and 60),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
                 and slug not in ('admin','api','buscar','noticia','etiqueta','rss','sitemaps','inicio')),
  description  text,
  kind         text not null default 'normal' check (kind in ('normal','video','regions')),
  position     int  not null default 100,
  show_in_menu boolean not null default true,
  created_at   timestamptz not null default now()
);

create table public.tags (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique check (length(name) between 2 and 60),
  slug       text not null unique,
  created_at timestamptz not null default now()
);

-- ---------- Multimedia ----------
create table public.media (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('image','video')),
  path        text not null unique,
  url         text not null,
  og_path     text,
  og_url      text,                       -- JPG 1200x630 para WhatsApp/Facebook/X
  alt         text not null default '',
  credit      text not null default '',
  rights      text not null default 'propia'
                check (rights in ('propia','cedida','licenciada','creative_commons','dominio_publico','oficial')),
  source_url  text,
  width       int,
  height      int,
  bytes       bigint,
  mime        text,
  is_demo     boolean not null default false,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  search      tsvector generated always as (to_tsvector('public.es', alt || ' ' || credit)) stored
);
create index media_search_idx on public.media using gin (search);
create index media_created_idx on public.media (created_at desc);

-- ---------- Noticias ----------
create table public.articles (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 120),
  title              text not null check (length(title) between 4 and 220),
  subtitle           text not null default '',
  body_html          text not null default '',
  status             public.article_status not null default 'draft',
  category_id        uuid references public.categories(id) on delete restrict,
  author_id          uuid references public.profiles(id) on delete set null,
  byline             text not null default 'Equipo Editorial Noticias Sin Cuentos',

  cover_media_id     uuid references public.media(id) on delete set null,
  cover_url          text,
  cover_og_url       text,
  cover_alt          text not null default '',
  cover_credit       text not null default '',
  cover_width        int,
  cover_height       int,
  gallery            jsonb not null default '[]',   -- [{url,alt,credit,width,height}]
  video_url          text,                          -- archivo propio o enlace de YouTube/TikTok/Instagram/Facebook
  video_vertical     boolean not null default false,

  sources            jsonb not null default '[]',   -- [{title,url}]
  corrections        jsonb not null default '[]',   -- [{date,text}]
  department         text,
  city               text,

  is_breaking        boolean not null default false,
  breaking_until     timestamptz,
  is_sponsored       boolean not null default false,
  sponsor_name       text,
  is_demo            boolean not null default false,

  seo_title          text,
  seo_description    text,

  published_at       timestamptz,                   -- futura = programada
  content_updated_at timestamptz,                   -- última edición de contenido ya publicado
  deleted_at         timestamptz,
  view_count         bigint not null default 0,

  origin             text not null default 'manual' check (origin in ('manual','ia','api')),
  external_id        text unique,                   -- idempotencia para n8n
  source_url_key     text,                          -- URL de origen normalizada (duplicados)
  ai_meta            jsonb,

  updated_by         uuid references public.profiles(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  search             tsvector,

  constraint published_needs_date check (status not in ('scheduled','published') or published_at is not null),
  constraint published_needs_category check (status not in ('scheduled','published') or category_id is not null)
);
create index articles_public_idx   on public.articles (published_at desc) where deleted_at is null and status in ('published','scheduled');
create index articles_category_idx on public.articles (category_id, published_at desc);
create index articles_dept_idx     on public.articles (department, published_at desc) where department is not null;
create index articles_status_idx   on public.articles (status, updated_at desc);
create index articles_author_idx   on public.articles (author_id);
create index articles_source_idx   on public.articles (source_url_key) where source_url_key is not null;
create index articles_search_idx   on public.articles using gin (search);
create index articles_title_trgm   on public.articles using gin (title extensions.gin_trgm_ops);

create table public.article_tags (
  article_id uuid not null references public.articles(id) on delete cascade,
  tag_id     uuid not null references public.tags(id) on delete cascade,
  primary key (article_id, tag_id)
);
create index article_tags_tag_idx on public.article_tags (tag_id);

-- Direcciones anteriores: si cambia el slug, la URL vieja redirige
create table public.article_slugs (
  slug       text primary key,
  article_id uuid not null references public.articles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.article_revisions (
  id         bigint generated always as identity primary key,
  article_id uuid not null references public.articles(id) on delete cascade,
  editor_id  uuid references public.profiles(id) on delete set null,
  action     text not null,
  snapshot   jsonb not null,
  created_at timestamptz not null default now()
);
create index article_revisions_idx on public.article_revisions (article_id, id desc);

-- ---------- Portada ----------
create table public.carousel_items (
  position   smallint primary key check (position between 1 and 5),
  article_id uuid not null unique references public.articles(id) on delete cascade
);

create table public.home_blocks (
  id          uuid primary key default gen_random_uuid(),
  type        text not null check (type in ('latest','most_read','category','regions','videos','social')),
  title       text not null,
  category_id uuid references public.categories(id) on delete cascade,
  layout      text not null default 'grid' check (layout in ('lead_four','grid','columns','feature','media')),
  position    int  not null default 100,
  enabled     boolean not null default true,
  constraint category_block check (type <> 'category' or category_id is not null)
);

-- ---------- Configuración, páginas, pauta y mensajes ----------
create table public.settings (
  key        text primary key,
  value      jsonb not null,
  is_public  boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.pages (
  slug             text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title            text not null,
  body_html        text not null default '',
  meta_description text,
  form_kind        text check (form_kind in ('contacto','pauta','noticia')),
  position         int not null default 100,
  updated_at       timestamptz not null default now()
);

create table public.ads (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  placement    text not null check (placement in ('top','below_carousel','sidebar','between_blocks','in_article')),
  kind         text not null default 'image' check (kind in ('image','adsense')),
  image_url    text,
  image_width  int,
  image_height int,
  mobile_image_url text,
  link_url     text check (link_url is null or link_url ~ '^https?://'),
  adsense_slot text check (adsense_slot is null or adsense_slot ~ '^[0-9]{6,20}$'),
  starts_at    timestamptz not null default now(),
  ends_at      timestamptz,
  active       boolean not null default true,
  clicks       bigint not null default 0,
  created_at   timestamptz not null default now(),
  constraint ad_content check ((kind = 'image' and image_url is not null) or (kind = 'adsense' and adsense_slot is not null)),
  constraint ad_dates   check (ends_at is null or ends_at > starts_at)
);

create table public.submissions (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('contacto','pauta','noticia')),
  name       text not null check (length(name) <= 120),
  email      text not null check (length(email) <= 200),
  phone      text check (length(phone) <= 40),
  message    text not null check (length(message) <= 5000),
  link       text check (length(link) <= 500),
  status     text not null default 'nuevo' check (status in ('nuevo','atendido')),
  ip_hash    text,
  created_at timestamptz not null default now()
);
create index submissions_ip_idx on public.submissions (ip_hash, created_at);

-- ---------- Medición propia (sin datos personales: hash diario) ----------
create table public.view_events (
  article_id uuid not null references public.articles(id) on delete cascade,
  visitor    text not null,
  hour       timestamptz not null,
  primary key (article_id, visitor, hour)
);
create index view_events_hour_idx on public.view_events (hour);
create table public.view_daily (
  article_id uuid not null references public.articles(id) on delete cascade,
  day        date not null,
  views      int  not null default 0,
  primary key (article_id, day)
);
create index view_daily_day_idx on public.view_daily (day);

-- ---------- Integraciones ----------
create table public.api_keys (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  prefix       text not null,
  key_hash     text not null unique,      -- SHA-256; la clave completa se muestra una sola vez
  scopes       text[] not null default '{articles:read}',
  active       boolean not null default true,
  last_used_at timestamptz,
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);

create table public.webhooks (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  url        text not null check (url ~ '^https?://'),
  secret     text not null,
  events     text[] not null default '{article.published}',
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.webhook_deliveries (
  id              uuid primary key default gen_random_uuid(),
  webhook_id      uuid not null references public.webhooks(id) on delete cascade,
  event           text not null,
  article_id      uuid references public.articles(id) on delete set null,
  payload         jsonb not null,
  status          text not null default 'pending' check (status in ('pending','sending','ok','failed')),
  attempts        int not null default 0,
  next_attempt_at timestamptz not null default now(),
  error           text,
  created_at      timestamptz not null default now()
);
create index webhook_deliveries_pending on public.webhook_deliveries (next_attempt_at) where status in ('pending','sending');
create index webhook_deliveries_hook on public.webhook_deliveries (webhook_id, created_at desc);
