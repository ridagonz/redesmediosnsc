-- =====================================================================
-- Permisos por rol, historial, webhooks, vistas y publicación programada
-- =====================================================================

create function private.my_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid()) and active
$$;
create function private.is_staff() returns boolean language sql stable security definer set search_path = '' as $$
  select private.my_role() is not null $$;
create function private.is_editor() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() in ('admin','editor'), false) $$;
create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() = 'admin', false) $$;
grant usage on schema private to authenticated, service_role;
grant execute on all functions in schema private to authenticated, service_role;

-- Regla única de "visible al público". Incluye programadas cuya hora ya llegó:
-- la noticia sale a tiempo aunque la tarea automática esté detenida.
create function public.is_public(a public.articles) returns boolean language sql stable set search_path = '' as $$
  select a.deleted_at is null and a.status in ('published','scheduled') and a.published_at <= now() $$;

-- ---------- Antes de guardar una noticia ----------
create function private.articles_before() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_uid  uuid := auth.uid();
  v_role public.user_role := private.my_role();
begin
  -- Contar una lectura no es una edición: no toca fechas, búsqueda ni bloqueo de edición simultánea
  if tg_op = 'UPDATE' and new.view_count <> old.view_count then
    if v_uid is null then return new; end if;
    new.view_count := old.view_count;  -- nadie del equipo altera el contador
  end if;
  if v_uid is not null then new.updated_by := v_uid; end if;

  -- Un redactor solo trabaja borradores propios y no decide portada ni pauta
  if v_role = 'redactor' then
    if new.status not in ('draft','review') then
      raise exception 'Tu rol no permite publicar. Envía la noticia a revisión.' using errcode = '42501';
    end if;
    if tg_op = 'INSERT' then
      new.author_id := v_uid; new.is_breaking := false; new.is_sponsored := false; new.is_demo := false;
    else
      new.author_id := old.author_id; new.is_breaking := old.is_breaking;
      new.is_sponsored := old.is_sponsored; new.sponsor_name := old.sponsor_name; new.is_demo := old.is_demo;
    end if;
  end if;

  if new.status in ('published','scheduled') then
    new.published_at := coalesce(new.published_at, now());
    new.status := case when new.published_at > now() then 'scheduled' else 'published' end;
  end if;

  if tg_op = 'UPDATE' then
    new.updated_at := now();
    if old.status = 'published' and new.status = 'published' and (
      old.title, old.subtitle, old.body_html, old.corrections::text, old.cover_url, old.sources::text
      ) is distinct from (new.title, new.subtitle, new.body_html, new.corrections::text, new.cover_url, new.sources::text)
    then new.content_updated_at := now(); end if;
  end if;

  new.search :=
    setweight(to_tsvector('public.es', new.title), 'A') ||
    setweight(to_tsvector('public.es', new.subtitle), 'B') ||
    setweight(to_tsvector('public.es', concat_ws(' ', new.department, new.city)), 'B') ||
    setweight(to_tsvector('public.es', regexp_replace(new.body_html, '<[^>]+>', ' ', 'g')), 'C');
  return new;
end $$;

-- ---------- Webhooks: cola de envíos ----------
create function private.enqueue(p_event text, a public.articles) returns void
language sql security definer set search_path = '' as $$
  insert into public.webhook_deliveries (webhook_id, event, article_id, payload)
  select w.id, p_event, a.id, jsonb_build_object(
    'event', p_event, 'occurred_at', now(),
    'article', jsonb_build_object(
      'id', a.id, 'slug', a.slug, 'title', a.title, 'subtitle', a.subtitle, 'status', a.status,
      'category', (select c.slug from public.categories c where c.id = a.category_id),
      'tags', (select coalesce(jsonb_agg(t.name), '[]') from public.article_tags x join public.tags t on t.id = x.tag_id where x.article_id = a.id),
      'image', a.cover_og_url, 'published_at', a.published_at, 'external_id', a.external_id, 'is_demo', a.is_demo))
  from public.webhooks w where w.active and p_event = any (w.events)
$$;

-- ---------- Después de guardar: historial, URL anteriores y eventos ----------
create function private.articles_after() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_action text; v_content boolean;
begin
  if tg_op = 'INSERT' then
    v_action := 'creada';
    perform private.enqueue('article.created', new);
    if new.status = 'published' and new.deleted_at is null then perform private.enqueue('article.published', new); end if;
  else
    v_content := (to_jsonb(old) - '{view_count,updated_at,updated_by,search,content_updated_at,ai_meta,cover_media_id}'::text[])
      is distinct from (to_jsonb(new) - '{view_count,updated_at,updated_by,search,content_updated_at,ai_meta,cover_media_id}'::text[]);
    if not v_content then return null; end if;
    v_action := case
      when old.deleted_at is null and new.deleted_at is not null then 'enviada a papelera'
      when old.deleted_at is not null and new.deleted_at is null then 'recuperada'
      when old.status is distinct from new.status then
        case new.status when 'published' then 'publicada' when 'scheduled' then 'programada' when 'archived' then 'archivada'
          when 'review' then 'enviada a revisión'
          else case when old.status in ('published','scheduled') then 'despublicada' else 'pasada a borrador' end end
      else 'editada' end;
    if old.slug <> new.slug and old.published_at is not null then
      delete from public.article_slugs where slug = new.slug;
      insert into public.article_slugs (slug, article_id) values (old.slug, new.id)
        on conflict (slug) do update set article_id = excluded.article_id;
    end if;
    if new.status = 'published' and new.deleted_at is null and (old.status <> 'published' or old.deleted_at is not null) then
      perform private.enqueue('article.published', new);
    elsif old.status = 'published' and old.deleted_at is null and (new.status <> 'published' or new.deleted_at is not null) then
      perform private.enqueue('article.unpublished', new);
    elsif new.status = 'published' and new.deleted_at is null then
      perform private.enqueue('article.updated', new);
    end if;
  end if;
  insert into public.article_revisions (article_id, editor_id, action, snapshot)
  values (new.id, auth.uid(), v_action,
    to_jsonb(new) - '{search,view_count,ai_meta}'::text[]);
  return null;
end $$;

create trigger articles_before before insert or update on public.articles for each row execute function private.articles_before();
create trigger articles_after  after  insert or update on public.articles for each row execute function private.articles_after();

-- Una dirección ya usada por otra noticia no puede reciclarse
create function private.slug_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.article_slugs s where s.slug = new.slug and s.article_id <> new.id) then
    raise exception 'La dirección "%" ya perteneció a otra noticia. Usa una distinta.', new.slug using errcode = '23505';
  end if;
  return new;
end $$;
create trigger articles_slug_guard before insert or update of slug on public.articles for each row execute function private.slug_guard();

-- Categorías y páginas comparten el primer nivel de la URL
create function private.top_slug_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (tg_table_name = 'categories' and exists (select 1 from public.pages where slug = new.slug))
     or (tg_table_name = 'pages' and exists (select 1 from public.categories where slug = new.slug)) then
    raise exception 'La dirección "%" ya está en uso.', new.slug using errcode = '23505';
  end if;
  return new;
end $$;
create trigger categories_slug_guard before insert or update of slug on public.categories for each row execute function private.top_slug_guard();
create trigger pages_slug_guard before insert or update of slug on public.pages for each row execute function private.top_slug_guard();

-- ---------- Operaciones atómicas del panel ----------
create function public.set_carousel(ids uuid[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_editor() then raise exception 'Sin permiso' using errcode = '42501'; end if;
  if cardinality(ids) > 5 then raise exception 'El carrusel admite cinco noticias.'; end if;
  delete from public.carousel_items where true;
  insert into public.carousel_items (position, article_id) select o, i from unnest(ids) with ordinality as t(i, o);
end $$;

create function public.reorder(kind text, ids uuid[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  if kind = 'categories' and private.is_editor() then
    update public.categories c set position = t.o * 10 from unnest(ids) with ordinality as t(i, o) where c.id = t.i;
  elsif kind = 'home_blocks' and private.is_admin() then
    update public.home_blocks b set position = t.o * 10 from unnest(ids) with ordinality as t(i, o) where b.id = t.i;
  else raise exception 'Sin permiso' using errcode = '42501'; end if;
end $$;

create function public.delete_category(target uuid, reassign_to uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not (private.is_editor() or coalesce(auth.role(), '') = 'service_role') then raise exception 'Sin permiso' using errcode = '42501'; end if;
  select count(*) into n from public.articles where category_id = target;
  if n > 0 then
    if reassign_to is null or reassign_to = target or not exists (select 1 from public.categories where id = reassign_to) then
      raise exception 'La categoría tiene % noticias. Elige a cuál categoría moverlas.', n using errcode = '23503';
    end if;
    update public.articles set category_id = reassign_to where category_id = target;
  end if;
  delete from public.categories where id = target;
  return n;
end $$;

-- ---------- Consultas públicas ----------
create function public.search_articles(q text, lim int default 20, off int default 0)
returns table (id uuid, total bigint) language sql stable security definer set search_path = '' as $$
  with query as (select websearch_to_tsquery('public.es', left(q, 200)) as t)
  select a.id, count(*) over () from public.articles a, query
  where a.search @@ query.t and public.is_public(a)
  order by ts_rank(a.search, query.t) * (1 / (1 + extract(epoch from now() - a.published_at) / 7776000)) desc, a.published_at desc
  limit least(lim, 50) offset greatest(off, 0)
$$;

create function public.most_read(lim int default 5) returns table (id uuid, views bigint)
language sql stable security definer set search_path = '' as $$
  select a.id, count(v.visitor) from public.articles a
  join public.view_events v on v.article_id = a.id and v.hour > now() - interval '24 hours'
  where public.is_public(a)
  group by a.id order by count(v.visitor) desc, a.published_at desc limit least(lim, 20)
$$;

-- Visitas por día para el panel (respeta la política de lectura del equipo)
create function public.visits_by_day(from_day date) returns table (day date, views bigint)
language sql stable set search_path = '' as $$
  select v.day, sum(v.views)::bigint from public.view_daily v where v.day >= from_day group by v.day order by v.day $$;


create function public.similar_articles(p_title text, p_exclude uuid default null)
returns table (id uuid, title text, slug text, status public.article_status, published_at timestamptz, score real)
language sql stable security definer set search_path = '' as $$
  select a.id, a.title, a.slug, a.status, a.published_at, extensions.similarity(a.title, p_title) as score
  from public.articles a
  where (private.is_staff() or coalesce(auth.role(), '') = 'service_role')
    and a.deleted_at is null and a.id is distinct from p_exclude
    and a.created_at > now() - interval '60 days'
    and extensions.similarity(a.title, p_title) > 0.38
  order by score desc limit 5
$$;

-- ---------- Medición ----------
create function public.register_view(p_article uuid, p_visitor text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.articles a where a.id = p_article and public.is_public(a)) then return; end if;
  insert into public.view_events values (p_article, p_visitor, date_trunc('hour', now())) on conflict do nothing;
  if found then
    insert into public.view_daily values (p_article, (now() at time zone 'America/Bogota')::date, 1)
      on conflict (article_id, day) do update set views = public.view_daily.views + 1;
    update public.articles set view_count = view_count + 1 where id = p_article;
  end if;
end $$;

create function public.click_ad(p_ad uuid) returns text language sql security definer set search_path = '' as $$
  update public.ads set clicks = clicks + 1
  where id = p_ad and active and starts_at <= now() and (ends_at is null or ends_at > now()) returning link_url $$;

-- ---------- Tareas automáticas ----------
create function public.publish_due_articles() returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.articles set status = 'published'
  where status = 'scheduled' and published_at <= now() and deleted_at is null;
  get diagnostics n = row_count;
  update public.articles set is_breaking = false, breaking_until = null where is_breaking and breaking_until <= now();
  delete from public.view_events where hour < now() - interval '48 hours';
  return n;
end $$;

-- Entrega segura: dos procesos nunca toman el mismo envío
create function public.claim_deliveries(lim int default 20) returns setof public.webhook_deliveries
language sql security definer set search_path = '' as $$
  update public.webhook_deliveries d
  set status = 'sending', attempts = attempts + 1, next_attempt_at = now() + interval '5 minutes'
  where d.id in (select id from public.webhook_deliveries
    where status in ('pending','sending') and next_attempt_at <= now()
    order by next_attempt_at limit lim for update skip locked)
  returning d.*
$$;

-- URL del sitio y clave para que la base de datos avise a la aplicación (ver docs/INSTALACION.md)
create table private.app_config (key text primary key, value text not null);
create function private.tick() returns void language plpgsql security definer set search_path = '' as $$
declare v_n int; v_url text; v_secret text;
begin
  v_n := public.publish_due_articles();
  select value into v_url from private.app_config where key = 'app_url';
  select value into v_secret from private.app_config where key = 'cron_secret';
  if v_url is not null and v_secret is not null and (v_n > 0 or exists (
    select 1 from public.webhook_deliveries where status in ('pending','sending') and next_attempt_at <= now())) then
    perform net.http_post(url := v_url || '/api/cron/tareas',
      headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'), body := '{}'::jsonb);
  end if;
end $$;

create extension if not exists pg_net;
create extension if not exists pg_cron;
select cron.schedule('nsc-tareas', '* * * * *', 'select private.tick()');

-- =====================================================================
-- RLS
-- =====================================================================
do $$ declare t text; begin
  foreach t in array array['profiles','categories','tags','media','articles','article_tags','article_slugs','article_revisions',
    'carousel_items','home_blocks','settings','pages','ads','submissions','view_events','view_daily','api_keys','webhooks','webhook_deliveries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Lectura pública, columna por columna: lo interno (IA, origen, autoría) no sale al visitante
grant select on public.categories, public.tags, public.article_tags, public.article_slugs, public.carousel_items, public.home_blocks, public.pages to anon;
grant select (key, value, is_public) on public.settings to anon;
grant select (id, full_name, position, bio, show_public, active) on public.profiles to anon;
grant select (id, placement, kind, image_url, image_width, image_height, mobile_image_url, adsense_slot, starts_at, ends_at, active, name) on public.ads to anon;
grant select (id, slug, title, subtitle, body_html, status, category_id, byline, cover_url, cover_og_url, cover_alt, cover_credit, cover_width, cover_height,
  gallery, video_url, video_vertical, sources, corrections, department, city, is_breaking, breaking_until, is_sponsored, sponsor_name, is_demo,
  seo_title, seo_description, published_at, content_updated_at, deleted_at) on public.articles to anon;

create policy pub_read on public.categories     for select to anon, authenticated using (true);
create policy pub_read on public.tags           for select to anon, authenticated using (true);
create policy pub_read on public.home_blocks    for select to anon, authenticated using (true);
create policy pub_read on public.pages          for select to anon, authenticated using (true);
create policy pub_read on public.settings       for select to anon using (is_public);
create policy pub_read on public.profiles       for select to anon using (active and show_public);
create policy pub_read on public.ads            for select to anon using (active and starts_at <= now() and (ends_at is null or ends_at > now()));
create policy pub_read on public.articles       for select to anon using (deleted_at is null and status in ('published','scheduled') and published_at <= now());
create policy pub_read on public.article_tags   for select to anon using (exists (select 1 from public.articles a where a.id = article_id));
create policy pub_read on public.article_slugs  for select to anon using (exists (select 1 from public.articles a where a.id = article_id));
create policy pub_read on public.carousel_items for select to anon using (true);

-- Equipo
create policy staff_read on public.profiles for select to authenticated using ((select private.is_staff()) or id = (select auth.uid()));
create policy admin_write on public.profiles for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy editor_write on public.categories     for all to authenticated using ((select private.is_editor())) with check ((select private.is_editor()));
create policy staff_insert on public.tags           for insert to authenticated with check ((select private.is_staff()));
create policy editor_write on public.tags           for all to authenticated using ((select private.is_editor())) with check ((select private.is_editor()));
create policy staff_read   on public.carousel_items for select to authenticated using ((select private.is_staff()));
create policy admin_write  on public.home_blocks    for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_write  on public.pages          for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy staff_read   on public.settings       for select to authenticated using ((select private.is_admin()) or (is_public and (select private.is_staff())));
create policy admin_write  on public.settings       for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy staff_read   on public.ads            for select to authenticated using ((select private.is_staff()));
create policy admin_write  on public.ads            for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy editor_all   on public.submissions    for all to authenticated using ((select private.is_editor())) with check ((select private.is_editor()));

create policy staff_read   on public.media for select to authenticated using ((select private.is_staff()));
create policy staff_insert on public.media for insert to authenticated with check ((select private.is_staff()) and uploaded_by = (select auth.uid()));
create policy own_update   on public.media for update to authenticated using ((select private.is_editor()) or uploaded_by = (select auth.uid()))
  with check ((select private.is_editor()) or uploaded_by = (select auth.uid()));
create policy editor_delete on public.media for delete to authenticated using ((select private.is_editor()));

-- Noticias
create policy staff_read on public.articles for select to authenticated using (
  (select private.is_editor()) or ((select private.is_staff()) and (author_id = (select auth.uid())
    or (deleted_at is null and status in ('published','scheduled') and published_at <= now()))));
create policy staff_insert on public.articles for insert to authenticated with check ((select private.is_staff()));
create policy staff_update on public.articles for update to authenticated
  using ((select private.is_editor()) or ((select private.is_staff()) and author_id = (select auth.uid()) and status in ('draft','review')))
  with check ((select private.is_editor()) or ((select private.is_staff()) and author_id = (select auth.uid()) and status in ('draft','review')));
create policy admin_delete on public.articles for delete to authenticated using ((select private.is_admin()));

create policy staff_read on public.article_tags for select to authenticated using (exists (select 1 from public.articles a where a.id = article_id));
create policy staff_write on public.article_tags for all to authenticated
  using (exists (select 1 from public.articles a where a.id = article_id and ((select private.is_editor()) or (a.author_id = (select auth.uid()) and a.status in ('draft','review')))))
  with check (exists (select 1 from public.articles a where a.id = article_id and ((select private.is_editor()) or (a.author_id = (select auth.uid()) and a.status in ('draft','review')))));
create policy staff_read on public.article_slugs for select to authenticated using ((select private.is_staff()));
revoke insert, update, delete on public.article_revisions, public.article_slugs, public.view_events, public.view_daily, public.carousel_items from authenticated;
create policy staff_read on public.article_revisions for select to authenticated
  using (exists (select 1 from public.articles a where a.id = article_id and ((select private.is_editor()) or a.author_id = (select auth.uid()))));
create policy staff_read on public.view_daily for select to authenticated using ((select private.is_staff()));

-- Integraciones: solo administradores; el hash de la clave no se puede leer
revoke select on public.api_keys from authenticated;
grant select (id, name, prefix, scopes, active, last_used_at, created_by, created_at) on public.api_keys to authenticated;
create policy admin_all on public.api_keys           for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.webhooks           for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_all on public.webhook_deliveries for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- Funciones: quién puede llamar cada una
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_public(public.articles) to anon, authenticated, service_role;
grant execute on function public.search_articles(text, int, int), public.most_read(int) to anon, authenticated, service_role;
grant execute on function public.set_carousel(uuid[]), public.reorder(text, uuid[]), public.visits_by_day(date) to authenticated;
grant execute on function public.delete_category(uuid, uuid), public.similar_articles(text, uuid) to authenticated, service_role;
grant execute on function public.register_view(uuid, text), public.click_ad(uuid), public.publish_due_articles(), public.claim_deliveries(int) to service_role;

-- ---------- Almacenamiento ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800, array['image/jpeg','image/png','image/webp','image/avif','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict (id) do nothing;
create policy "nsc staff sube"  on storage.objects for insert to authenticated with check (bucket_id = 'media' and (select private.is_staff()));
create policy "nsc staff lista" on storage.objects for select to authenticated using (bucket_id = 'media' and (select private.is_staff()));
create policy "nsc borra"       on storage.objects for delete to authenticated using (bucket_id = 'media' and ((select private.is_editor()) or owner_id = (select auth.uid())::text));
