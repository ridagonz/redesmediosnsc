-- =====================================================================
-- Seguridad: RLS por rol (admin / editor / client) y por perfil
-- N8N escribe con la secret key (service_role) y no pasa por RLS.
-- =====================================================================

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.current_role() returns public.app_role_t
language sql stable security definer set search_path = '' as $$
  select role from public.app_users where user_id = (select auth.uid())
$$;

create or replace function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select role in ('admin','editor') from public.app_users where user_id = (select auth.uid())), false)
$$;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'admin' from public.app_users where user_id = (select auth.uid())), false)
$$;

create or replace function private.visible_profile_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select p.id from public.profiles p
  where (select private.is_staff())
  union
  select cp.profile_id
  from public.client_profiles cp
  join public.app_users u on u.client_id = cp.client_id
  where u.user_id = (select auth.uid())
$$;

grant execute on all functions in schema private to authenticated;

-- ---------- Activar RLS ----------
alter table public.clients               enable row level security;
alter table public.profiles              enable row level security;
alter table public.client_profiles       enable row level security;
alter table public.social_accounts       enable row level security;
alter table public.account_daily_metrics enable row level security;
alter table public.posts                 enable row level security;
alter table public.post_metrics_daily    enable row level security;
alter table public.monthly_reports       enable row level security;
alter table public.app_users             enable row level security;
alter table public.ingestion_runs        enable row level security;

-- ---------- clients ----------
create policy clients_select on public.clients for select to authenticated
  using ((select private.is_staff()) or id = (select client_id from public.app_users where user_id = (select auth.uid())));
create policy clients_admin on public.clients for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------- profiles ----------
create policy profiles_select on public.profiles for select to authenticated
  using (id in (select private.visible_profile_ids()));
create policy profiles_staff_write on public.profiles for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- ---------- client_profiles ----------
create policy cp_select on public.client_profiles for select to authenticated
  using ((select private.is_staff()) or profile_id in (select private.visible_profile_ids()));
create policy cp_admin on public.client_profiles for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------- social_accounts ----------
create policy sa_select on public.social_accounts for select to authenticated
  using (profile_id in (select private.visible_profile_ids()));
create policy sa_staff_write on public.social_accounts for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- ---------- account_daily_metrics ----------
create policy adm_select on public.account_daily_metrics for select to authenticated
  using (account_id in (select a.id from public.social_accounts a where a.profile_id in (select private.visible_profile_ids())));

-- ---------- posts ----------
create policy posts_select on public.posts for select to authenticated
  using (account_id in (select a.id from public.social_accounts a where a.profile_id in (select private.visible_profile_ids())));

-- ---------- post_metrics_daily ----------
create policy pmd_select on public.post_metrics_daily for select to authenticated
  using (post_id in (
    select p.id from public.posts p
    join public.social_accounts a on a.id = p.account_id
    where a.profile_id in (select private.visible_profile_ids())));

-- ---------- monthly_reports ----------
-- Staff ve y edita todo. Cliente ve solo informes publicados de sus perfiles.
create policy mr_staff on public.monthly_reports for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy mr_client_select on public.monthly_reports for select to authenticated
  using (status = 'published' and profile_id in (select private.visible_profile_ids()));

-- ---------- app_users ----------
create policy au_self on public.app_users for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy au_admin on public.app_users for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------- ingestion_runs ----------
create policy ir_staff on public.ingestion_runs for select to authenticated
  using ((select private.is_staff()));

-- anon no ve nada
revoke all on all tables in schema public from anon;
