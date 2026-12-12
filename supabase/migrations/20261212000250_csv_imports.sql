-- =====================================================================
-- Importación por CSV (Meta Business Suite / TikTok Studio)
-- Misma estructura que la API: el día que se conecte Meta, solo cambia el origen.
-- =====================================================================

create table public.import_batches (
  id            uuid primary key default gen_random_uuid(),
  source        text not null default 'csv',           -- csv | api
  filename      text,
  file_sha256   text,                                  -- evita recargar el mismo archivo dos veces
  platform      public.platform_t,
  account_id    uuid references public.social_accounts(id) on delete set null,
  level         text not null,                         -- posts | account | stories
  period_start  date,
  period_end    date,
  snapshot_date date,                                  -- fecha de exportación (las métricas del CSV son acumuladas a esa fecha)
  rows_read     int default 0,
  rows_upserted int default 0,
  notes         jsonb,
  created_by    uuid references auth.users(id),
  created_at    timestamptz not null default now(),
  unique (file_sha256, account_id)
);

alter table public.import_batches enable row level security;
create policy ib_staff on public.import_batches for select to authenticated using ((select private.is_staff()));

alter table public.posts
  add column source text not null default 'api',
  add column preview_source text,                      -- screenshot | og | api | null
  add column import_batch_id uuid references public.import_batches(id) on delete set null;

alter table public.account_daily_metrics
  add column source text not null default 'api';

-- Alias de nombres que aparecen en los CSV (nombre de página/cuenta, portafolio, @usuario)
-- para detectar automáticamente a qué perfil y red pertenece cada archivo.
create table public.account_aliases (
  alias       text primary key,                         -- en minúsculas, sin tildes
  account_id  uuid not null references public.social_accounts(id) on delete cascade
);
alter table public.account_aliases enable row level security;
create policy aa_staff on public.account_aliases for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
