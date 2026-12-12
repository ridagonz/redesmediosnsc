-- =====================================================================
-- Dashboard de seguimiento de redes · Esquema base
-- Meta Graph API -> N8N -> Supabase -> Next.js (Vercel)
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Tipos ----------
create type public.platform_t   as enum ('facebook', 'instagram', 'tiktok');
create type public.post_format_t as enum ('image', 'video', 'reel', 'carousel', 'story', 'text', 'link', 'live', 'other');
create type public.app_role_t   as enum ('admin', 'editor', 'client');
create type public.report_status_t as enum ('draft', 'published');

-- ---------- Clientes (quienes ven el dashboard) ----------
create table public.clients (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique,
  created_at  timestamptz not null default now()
);

-- ---------- Perfiles de noticias (marca editorial) ----------
-- display_name = nombre público del perfil
-- portfolio_name = nombre del portafolio comercial en Meta Business (distinto)
create table public.profiles (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique,
  display_name    text not null,
  portfolio_name  text,
  region          text,
  color           text default '#475569',
  sort_order      int  not null default 100,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now()
);

-- Qué perfiles ve cada cliente (N:M)
create table public.client_profiles (
  client_id   uuid not null references public.clients(id) on delete cascade,
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  primary key (client_id, profile_id)
);

-- ---------- Cuentas por red social ----------
-- Los tokens NO se guardan aquí: viven en credenciales de N8N.
create table public.social_accounts (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid not null references public.profiles(id) on delete cascade,
  platform      public.platform_t not null,
  external_id   text,                 -- Page ID (FB) / IG User ID / TikTok open_id
  username      text,
  name          text,
  picture_url   text,
  is_active     boolean not null default true,
  connected_at  timestamptz,
  last_synced_at timestamptz,
  created_at    timestamptz not null default now(),
  unique (profile_id, platform),
  unique (platform, external_id)
);

-- ---------- Métricas diarias de cuenta ----------
create table public.account_daily_metrics (
  account_id      uuid not null references public.social_accounts(id) on delete cascade,
  date            date not null,
  followers       bigint,
  new_follows     bigint,
  unfollows       bigint,
  views           bigint,     -- FB page_media_view / IG views
  reach           bigint,     -- FB page_total_media_view_unique / IG reach
  engagements     bigint,     -- FB page_post_engagements / IG total_interactions
  profile_visits  bigint,
  is_demo         boolean not null default false,
  raw             jsonb,
  updated_at      timestamptz not null default now(),
  primary key (account_id, date)
);

-- ---------- Publicaciones ----------
create table public.posts (
  id                    uuid primary key default gen_random_uuid(),
  account_id            uuid not null references public.social_accounts(id) on delete cascade,
  external_id           text not null,
  format                public.post_format_t not null default 'other',
  media_product_type    text,           -- IG: FEED / REELS / STORY
  caption               text,
  permalink             text,
  thumbnail_source_url  text,           -- URL de Meta (caduca)
  thumbnail_path        text,           -- ruta permanente en Storage (bucket thumbnails)
  published_at          timestamptz not null,
  expires_at            timestamptz,    -- stories: published_at + 24h
  is_demo               boolean not null default false,
  raw                   jsonb,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (account_id, external_id)
);
create index posts_published_idx on public.posts (published_at desc);
create index posts_account_published_idx on public.posts (account_id, published_at desc);
create index posts_thumb_pending_idx on public.posts (created_at) where thumbnail_path is null;

-- ---------- Snapshot diario de métricas por publicación ----------
create table public.post_metrics_daily (
  post_id             uuid not null references public.posts(id) on delete cascade,
  snapshot_date       date not null,
  views               bigint,   -- FB post_media_view / IG views
  reach               bigint,   -- FB post_total_media_view_unique / IG reach
  likes               bigint,   -- IG likes / FB reacciones "like"
  reactions           bigint,   -- FB total reacciones
  comments            bigint,
  shares              bigint,
  saves               bigint,
  clicks              bigint,   -- FB post_clicks
  video_views         bigint,   -- FB post_video_views / FB reels plays
  avg_watch_time_ms   bigint,
  replies             bigint,   -- stories
  navigation          bigint,   -- stories
  profile_visits      bigint,
  follows             bigint,
  total_interactions  bigint,
  raw                 jsonb,
  updated_at          timestamptz not null default now(),
  primary key (post_id, snapshot_date)
);
create index pmd_snapshot_idx on public.post_metrics_daily (snapshot_date);

-- ---------- Informe mensual editable ----------
-- profile_id null = informe de red completa
create table public.monthly_reports (
  id              uuid primary key default gen_random_uuid(),
  month           date not null check (extract(day from month) = 1),
  profile_id      uuid references public.profiles(id) on delete cascade,
  what_was_done   text not null default '',
  strategy        text not null default '',
  findings        text not null default '',
  next_steps      text not null default '',
  status          public.report_status_t not null default 'draft',
  updated_by      uuid references auth.users(id),
  updated_at      timestamptz not null default now(),
  created_at      timestamptz not null default now()
);
create unique index monthly_reports_scope_uidx
  on public.monthly_reports (month, coalesce(profile_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- ---------- Usuarios de la app ----------
create table public.app_users (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  role        public.app_role_t not null default 'client',
  client_id   uuid references public.clients(id) on delete set null,
  created_at  timestamptz not null default now(),
  check (role <> 'client' or client_id is not null)
);

-- ---------- Bitácora de ingestas (monitoreo N8N) ----------
create table public.ingestion_runs (
  id           bigint generated always as identity primary key,
  workflow     text not null,
  account_id   uuid references public.social_accounts(id) on delete set null,
  status       text not null default 'ok',   -- ok | error
  posts_upserted int default 0,
  details      jsonb,
  created_at   timestamptz not null default now()
);

-- ---------- updated_at automático ----------
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create trigger trg_posts_touch   before update on public.posts           for each row execute function public.touch_updated_at();
create trigger trg_reports_touch before update on public.monthly_reports for each row execute function public.touch_updated_at();
