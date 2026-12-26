-- Daily reminder: one Web Push notification a day, at the hour the user chose, when the mission
-- of the day is not finished.
--
--  * profiles.reminder_time: local hour of the reminder. It does nothing by itself: the reminder is
--    on when the user has at least one push subscription.
--  * profiles.reminder_sent_on: local day of the last reminder (written by the job only).
--  * push_subscriptions: one row per browser that accepted notifications. The keys can only be
--    read by the service role; the owner sees which endpoints are theirs and can delete them.
--  * save_push_subscription: a browser has a single endpoint, so when another account signs in on
--    it the row changes owner. RLS would refuse that, hence security definer. At most 10 devices
--    per user (the oldest go), which also bounds the rows claim_due_reminders returns.
--  * claim_due_reminders: marks the due users as reminded and returns their subscriptions, in one
--    statement: two overlapping runs never remind someone twice.

alter table public.profiles
  add column reminder_time time not null default '18:00',
  add column reminder_sent_on date;
grant update (reminder_time) on public.profiles to authenticated;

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

-- p_window: how late a reminder may still go out (a run can fail or be skipped). It
-- never crosses local midnight: past it, the reminder of the day is dropped.
create function public.claim_due_reminders(
  p_now timestamptz default now(),
  p_limit integer default 100,
  p_window interval default interval '3 hours'
) returns table (endpoint text, p256dh text, auth text)
language sql
set search_path = ''
as $$
  with due as (
    select p.id, l.day
    from public.profiles p
    cross join lateral (
      select (p_now at time zone p.time_zone) as ts, (p_now at time zone p.time_zone)::date as day
    ) l
    where p.reminder_sent_on is distinct from l.day
      and l.ts >= l.day + p.reminder_time
      and l.ts < l.day + p.reminder_time + p_window
      and exists (select 1 from public.push_subscriptions s where s.user_id = p.id)
      -- Not on a rest day (no language worked on that local weekday).
      and exists (
        select 1 from public.user_languages ul
        where ul.user_id = p.id and extract(isodow from l.day)::smallint = any (ul.days)
      )
      and not exists (
        select 1 from public.missions m
        where m.user_id = p.id and m.mission_date = l.day and m.completed_at is not null
      )
    order by p.id
    limit greatest(least(p_limit, 100), 0)
    for update of p skip locked
  ), claimed as (
    update public.profiles p set reminder_sent_on = due.day
    from due where p.id = due.id
    returning p.id
  )
  select s.endpoint, s.p256dh, s.auth
  from claimed join public.push_subscriptions s on s.user_id = claimed.id;
$$;

revoke execute on function public.claim_due_reminders(timestamptz, integer, interval)
  from public, anon, authenticated;
grant execute on function public.claim_due_reminders(timestamptz, integer, interval) to service_role;

alter table public.cron_runs drop constraint cron_runs_job_check;
alter table public.cron_runs add constraint cron_runs_job_check check (job in ('ingest', 'missions', 'reminders'));
