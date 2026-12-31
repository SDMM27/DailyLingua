-- Subject of the week: the learner picks, per language, the domain of their week (« De quoi as-tu envie
-- cette semaine ? ») and can change it any day; the quests written afterwards prefer contents of it.
--
--  * week_topics: one row per (user, language, week), the week being its Monday. A null topic is a choice
--    too (« Surprends-moi »): the app then gives each of the learner's domains its turn, as without a row.
--    The owner can read their rows; every write goes through set_week_topic. A choice follows its language.
--  * set_week_topic: security definer, called by the signed-in user. Only the current week can be set, in
--    the user's own time zone. It also purges the user's choices older than 60 days.
--  * The domain list is repeated in the check on purpose, as for mission_requests.
--
-- Errors the app maps: 28000 not signed in; P0002 the language is not one of the user's.

create table public.week_topics (
  user_id uuid not null references public.profiles (id) on delete cascade,
  language text not null,
  week_start date not null check (extract(isodow from week_start) = 1),
  topic text check (
    topic in (
      'société', 'culture', 'histoire', 'sciences', 'économie', 'politique',
      'littérature', 'cinéma', 'technologie', 'voyage', 'gastronomie', 'sport'
    )
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, language, week_start),
  foreign key (user_id, language) references public.user_languages (user_id, language) on delete cascade
);

alter table public.week_topics enable row level security;

revoke all on public.week_topics from anon, authenticated;
grant select on public.week_topics to authenticated;
grant select on public.week_topics to service_role;
create policy "week_topics: owner can read" on public.week_topics
  for select to authenticated
  using (user_id = (select auth.uid()));

create function public.set_week_topic(p_language text, p_topic text) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid constant uuid := (select auth.uid());
  v_week date;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select date_trunc('week', now() at time zone p.time_zone)::date into v_week from public.profiles p where p.id = uid;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.user_languages ul where ul.user_id = uid and ul.language = p_language) then
    raise exception 'language % is not one of the user''s', p_language using errcode = 'P0002';
  end if;

  insert into public.week_topics (user_id, language, week_start, topic)
  values (uid, p_language, v_week, p_topic)
  on conflict (user_id, language, week_start)
  do update set topic = excluded.topic, updated_at = now();

  delete from public.week_topics w where w.user_id = uid and w.week_start < v_week - 60;
end;
$$;

revoke execute on function public.set_week_topic(text, text) from public, anon;
grant execute on function public.set_week_topic(text, text) to authenticated;
