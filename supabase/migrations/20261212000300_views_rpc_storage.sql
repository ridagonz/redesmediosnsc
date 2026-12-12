-- =====================================================================
-- Vistas de lectura, RPC de ingesta (CSV hoy, API mañana), Storage y alta automática de usuarios
-- =====================================================================

-- ---------- Vista: última foto de métricas por publicación ----------
create or replace view public.v_post_latest
with (security_invoker = true) as
select
  p.id, p.account_id, a.profile_id, a.platform, p.external_id, p.format, p.media_product_type,
  p.caption, p.permalink, p.thumbnail_path, p.thumbnail_source_url, p.published_at, p.expires_at, p.is_demo, p.source, p.preview_source,
  m.snapshot_date,
  coalesce(m.views, 0)        as views,
  coalesce(m.reach, 0)        as reach,
  coalesce(m.likes, 0)        as likes,
  coalesce(m.reactions, m.likes, 0) as reactions,
  coalesce(m.comments, 0)     as comments,
  coalesce(m.shares, 0)       as shares,
  coalesce(m.saves, 0)        as saves,
  coalesce(m.clicks, 0)       as clicks,
  coalesce(m.video_views, 0)  as video_views,
  m.avg_watch_time_ms,
  coalesce(m.replies, 0)      as replies,
  coalesce(m.profile_visits,0) as profile_visits,
  coalesce(m.follows, 0)      as follows,
  coalesce(m.reactions, m.likes, 0) + coalesce(m.comments,0) + coalesce(m.shares,0) + coalesce(m.saves,0) + coalesce(m.replies,0) as engagement
from public.posts p
join public.social_accounts a on a.id = p.account_id
left join lateral (
  select * from public.post_metrics_daily d
  where d.post_id = p.id
  order by d.snapshot_date desc
  limit 1
) m on true;

grant select on public.v_post_latest to authenticated;

-- ---------- RPC de ingesta: un payload por cuenta y corrida ----------
-- payload = {
--   account_id, snapshot_date,
--   account: {username, name, picture_url},
--   account_metrics: [{date, followers, new_follows, unfollows, views, reach, engagements, profile_visits, raw}],
--   posts: [{external_id, format, media_product_type, caption, permalink, thumbnail_source_url,
--            published_at, expires_at, raw, metrics:{views, reach, likes, reactions, comments, shares,
--            saves, clicks, video_views, avg_watch_time_ms, replies, navigation, profile_visits, follows,
--            total_interactions, raw}}]
-- }
create or replace function public.ingest_account_payload(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account uuid := (payload->>'account_id')::uuid;
  v_snap    date := coalesce((payload->>'snapshot_date')::date, (now() at time zone 'America/Bogota')::date);
  v_post    jsonb;
  v_m       jsonb;
  v_post_id uuid;
  v_posts   int := 0;
  v_am      jsonb;
begin
  if v_account is null then
    raise exception 'account_id requerido';
  end if;

  -- metadatos de cuenta
  update public.social_accounts set
    username       = coalesce(payload#>>'{account,username}', username),
    name           = coalesce(payload#>>'{account,name}', name),
    external_id    = coalesce(external_id, payload#>>'{account,external_id}'),
    last_synced_at = now(),
    connected_at   = coalesce(connected_at, now())
  where id = v_account;

  -- métricas diarias de cuenta (puede venir más de un día)
  for v_am in select * from jsonb_array_elements(coalesce(payload->'account_metrics', '[]'::jsonb)) loop
    insert into public.account_daily_metrics as t
      (account_id, date, followers, new_follows, unfollows, views, reach, engagements, profile_visits, raw, source)
    values (
      v_account, (v_am->>'date')::date,
      (v_am->>'followers')::bigint, (v_am->>'new_follows')::bigint, (v_am->>'unfollows')::bigint,
      (v_am->>'views')::bigint, (v_am->>'reach')::bigint, (v_am->>'engagements')::bigint,
      (v_am->>'profile_visits')::bigint, v_am->'raw', coalesce(payload->>'source','api'))
    on conflict (account_id, date) do update set
      followers      = coalesce(excluded.followers, t.followers),
      new_follows    = coalesce(excluded.new_follows, t.new_follows),
      unfollows      = coalesce(excluded.unfollows, t.unfollows),
      views          = coalesce(excluded.views, t.views),
      reach          = coalesce(excluded.reach, t.reach),
      engagements    = coalesce(excluded.engagements, t.engagements),
      profile_visits = coalesce(excluded.profile_visits, t.profile_visits),
      raw            = coalesce(t.raw, '{}'::jsonb) || coalesce(excluded.raw, '{}'::jsonb),
      updated_at     = now();
  end loop;

  -- publicaciones + snapshot del día
  for v_post in select * from jsonb_array_elements(coalesce(payload->'posts', '[]'::jsonb)) loop
    insert into public.posts as t
      (account_id, external_id, format, media_product_type, caption, permalink,
       thumbnail_source_url, published_at, expires_at, raw, source, import_batch_id)
    values (
      v_account, v_post->>'external_id',
      coalesce(nullif(v_post->>'format',''), 'other')::public.post_format_t,
      v_post->>'media_product_type', v_post->>'caption', v_post->>'permalink',
      v_post->>'thumbnail_source_url', (v_post->>'published_at')::timestamptz,
      (v_post->>'expires_at')::timestamptz, v_post->'raw',
      coalesce(payload->>'source','api'), (payload->>'import_batch_id')::uuid)
    on conflict (account_id, external_id) do update set
      import_batch_id      = coalesce(excluded.import_batch_id, t.import_batch_id),
      format               = excluded.format,
      media_product_type   = coalesce(excluded.media_product_type, t.media_product_type),
      caption              = coalesce(excluded.caption, t.caption),
      permalink            = coalesce(excluded.permalink, t.permalink),
      thumbnail_source_url = coalesce(excluded.thumbnail_source_url, t.thumbnail_source_url),
      raw                  = coalesce(excluded.raw, t.raw)
    returning id into v_post_id;

    v_m := v_post->'metrics';
    if v_m is not null and jsonb_typeof(v_m) = 'object' then
      insert into public.post_metrics_daily as d
        (post_id, snapshot_date, views, reach, likes, reactions, comments, shares, saves, clicks,
         video_views, avg_watch_time_ms, replies, navigation, profile_visits, follows, total_interactions, raw)
      values (
        v_post_id, v_snap,
        (v_m->>'views')::bigint, (v_m->>'reach')::bigint, (v_m->>'likes')::bigint, (v_m->>'reactions')::bigint,
        (v_m->>'comments')::bigint, (v_m->>'shares')::bigint, (v_m->>'saves')::bigint, (v_m->>'clicks')::bigint,
        (v_m->>'video_views')::bigint, (v_m->>'avg_watch_time_ms')::bigint, (v_m->>'replies')::bigint,
        (v_m->>'navigation')::bigint, (v_m->>'profile_visits')::bigint, (v_m->>'follows')::bigint,
        (v_m->>'total_interactions')::bigint, v_m->'raw')
      on conflict (post_id, snapshot_date) do update set
        views = coalesce(excluded.views, d.views), reach = coalesce(excluded.reach, d.reach),
        likes = coalesce(excluded.likes, d.likes), reactions = coalesce(excluded.reactions, d.reactions),
        comments = coalesce(excluded.comments, d.comments), shares = coalesce(excluded.shares, d.shares),
        saves = coalesce(excluded.saves, d.saves), clicks = coalesce(excluded.clicks, d.clicks),
        video_views = coalesce(excluded.video_views, d.video_views),
        avg_watch_time_ms = coalesce(excluded.avg_watch_time_ms, d.avg_watch_time_ms),
        replies = coalesce(excluded.replies, d.replies), navigation = coalesce(excluded.navigation, d.navigation),
        profile_visits = coalesce(excluded.profile_visits, d.profile_visits),
        follows = coalesce(excluded.follows, d.follows),
        total_interactions = coalesce(excluded.total_interactions, d.total_interactions),
        raw = coalesce(excluded.raw, d.raw), updated_at = now();
    end if;
    v_posts := v_posts + 1;
  end loop;

  insert into public.ingestion_runs (workflow, account_id, status, posts_upserted, details)
  values (coalesce(payload->>'workflow', 'csv-import'), v_account, 'ok', v_posts,
          jsonb_build_object('snapshot_date', v_snap, 'errors', payload->'errors'));

  return jsonb_build_object('account_id', v_account, 'posts', v_posts, 'snapshot_date', v_snap);
end $$;

revoke all on function public.ingest_account_payload(jsonb) from public, anon, authenticated;
grant execute on function public.ingest_account_payload(jsonb) to service_role;

-- ---------- Usuarios ----------
-- Sin alta automática: el acceso se asigna explícitamente en app_users
-- (admin/editor, o client + client_id). Registros públicos desactivados en Auth.

-- ---------- Storage: miniaturas permanentes ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('thumbnails', 'thumbnails', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
