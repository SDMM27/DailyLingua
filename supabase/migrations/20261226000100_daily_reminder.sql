-- Reminders by Web Push notification, both optional:
--   * daily: one notification a day, at the hour the user chose, when something is left to do;
--   * by language: at another hour, one notification for each language not done yet that day.
--
--  * profiles.reminder_time / language_reminder_time: local hour of each kind, null = off. They only
--    act for a user with at least one push subscription.
--  * profiles.*_sent_on: local day of the last sending of each kind (written by the job only).
--  * push_subscriptions: one row per browser that accepted notifications. The keys can only be
--    read by the service role; the owner sees which endpoints are theirs and can delete them.
--  * save_push_subscription: a browser has a single endpoint, so when another account signs in on
--    it the row changes owner. RLS would refuse that, hence security definer. At most 10 devices
--    per user (the oldest go), which also bounds the rows claim_due_reminders returns.
--  * claim_due_reminders: marks the due users as reminded and returns what to send, in one
--    statement: two overlapping runs never remind someone twice.
--  * push_config: the app's own push keys, and the address and secret of the job route. Written by
--    the app server (service role), so there is nothing to copy by hand. Nobody else can read it.
--  * An hourly pg_cron job calls /api/cron/reminders through pg_net. Not GitHub Actions: its
--    schedules run hours late or are skipped, which a mission survives but a reminder does not.

alter table public.profiles
  add column reminder_time time default '18:00',
  add column language_reminder_time time,
  add column reminder_sent_on date,
  add column language_reminder_sent_on date;
grant update (reminder_time, language_reminder_time) on public.profiles to authenticated;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) between 1 and 200),
  auth text not null check (char_length(auth) between 1 and 100),
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select (user_id, endpoint), delete on public.push_subscriptions to authenticated;
grant select, insert, update, delete on public.push_subscriptions to service_role;
create policy "push_subscriptions: owner can read" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "push_subscriptions: owner can delete" on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid constant uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, created_at)
  values (uid, p_endpoint, p_p256dh, p_auth, clock_timestamp())
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = excluded.created_at;
  delete from public.push_subscriptions
  where id in (
    select s.id from public.push_subscriptions s
    where s.user_id = uid
    order by s.created_at desc, s.id
    offset 10
  );
end;
$$;

revoke execute on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

-- The languages worked on that local day and not done yet. Done = every activity of the language's
-- session is ticked; without a session (beginner path), a unit or the alphabet was practised that day.
create function public.pending_languages(p_user_id uuid, p_day date, p_time_zone text) returns setof text
language sql
stable
set search_path = ''
as $$
  select ul.language
  from public.user_languages ul
  left join public.missions m on m.user_id = ul.user_id and m.mission_date = p_day and m.status = 'ready'
  left join public.mission_sessions s on s.mission_id = m.id and s.language = ul.language
  where ul.user_id = p_user_id
    and extract(isodow from p_day)::smallint = any (ul.days)
    and case
      when s.id is not null then exists (
        select 1 from public.mission_activities a
        left join public.activity_progress p on p.activity_id = a.id
        where a.session_id = s.id and p.completed_at is null
      )
      -- The mission is ready without this language: only the beginner path (A1) has something to do.
      when m.id is not null and ul.level <> 'A1' then false
      else not exists (
        select 1 from public.unit_progress u
        where u.user_id = ul.user_id and u.language = ul.language
          and (u.updated_at at time zone p_time_zone)::date = p_day
      ) and not exists (
        select 1 from public.alphabet_cards c
        where c.user_id = ul.user_id and c.language = ul.language
          and (c.last_reviewed_on = p_day or c.added_on = p_day)
      )
    end;
$$;

revoke execute on function public.pending_languages(uuid, date, text) from public, anon, authenticated;
grant execute on function public.pending_languages(uuid, date, text) to service_role;

-- One row per notification: `language` is null for the daily one. p_limit counts users: 20 users x
-- 10 devices x 5 notifications stays within the 1000 rows PostgREST returns.
-- p_window: how late a reminder may still go out (a run can fail or be skipped). It never crosses
-- local midnight: past it, the reminder of the day is dropped.
create function public.claim_due_reminders(
  p_now timestamptz default now(),
  p_limit integer default 20,
  p_window interval default interval '3 hours'
) returns table (endpoint text, p256dh text, auth text, language text)
language sql
set search_path = ''
as $$
  with due as (
    select p.id, l.day, p.time_zone, k.daily, k.by_language
    from public.profiles p
    cross join lateral (
      select (p_now at time zone p.time_zone) as ts, (p_now at time zone p.time_zone)::date as day
    ) l
    cross join lateral (
      select
        coalesce(p.reminder_sent_on is distinct from l.day
          and l.ts >= l.day + p.reminder_time
          and l.ts < l.day + p.reminder_time + p_window, false) as daily,
        coalesce(p.language_reminder_sent_on is distinct from l.day
          and l.ts >= l.day + p.language_reminder_time
          and l.ts < l.day + p.language_reminder_time + p_window, false) as by_language
    ) k
    where (k.daily or k.by_language)
      and exists (select 1 from public.push_subscriptions s where s.user_id = p.id)
      and exists (select 1 from public.pending_languages(p.id, l.day, p.time_zone))
    order by p.id
    limit greatest(least(p_limit, 20), 0)
    for update of p skip locked
  ), claimed as (
    update public.profiles p
    set reminder_sent_on = case when due.daily then due.day else p.reminder_sent_on end,
        language_reminder_sent_on = case when due.by_language then due.day else p.language_reminder_sent_on end
    from due where p.id = due.id
    returning due.*
  )
  select s.endpoint, s.p256dh, s.auth, n.language
  from claimed c
  join public.push_subscriptions s on s.user_id = c.id
  cross join lateral (
    select null::text as language where c.daily
    union all
    select l from public.pending_languages(c.id, c.day, c.time_zone) l where c.by_language
  ) n;
$$;

revoke execute on function public.claim_due_reminders(timestamptz, integer, interval)
  from public, anon, authenticated;
grant execute on function public.claim_due_reminders(timestamptz, integer, interval) to service_role;

alter table public.cron_runs drop constraint cron_runs_job_check;
alter table public.cron_runs add constraint cron_runs_job_check check (job in ('ingest', 'missions', 'reminders'));

create table public.push_config (
  id boolean primary key default true check (id),
  public_key text not null,
  private_key text not null,
  app_url text check (app_url like 'https://%'),
  cron_secret text
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;
grant select, insert, update on public.push_config to service_role;

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Does nothing until the production app has written its address (local database, CI).
create function public.call_reminders_route() returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target record;
begin
  select c.app_url, c.cron_secret into target
  from public.push_config c
  where c.app_url is not null and c.cron_secret is not null;
  if not found then
    return;
  end if;
  perform net.http_get(
    url := target.app_url || '/api/cron/reminders',
    headers := jsonb_build_object('Authorization', 'Bearer ' || target.cron_secret),
    timeout_milliseconds := 60000
  );
end;
$$;

revoke execute on function public.call_reminders_route() from public, anon, authenticated, service_role;

select cron.schedule('reminders', '0 * * * *', 'select public.call_reminders_route()');
