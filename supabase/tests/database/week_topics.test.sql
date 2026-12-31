-- pgTAP tests for migration 20261231000200: week_topics (the subject chosen for the week) is read-only for
-- its owner and written through set_week_topic, for the current week only (in the user's time zone).
-- Run with `npm run db:test`. Everything is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-0000000000f7', 'authenticated', 'authenticated', 'wt-a@test.invalid'),
  ('00000000-0000-0000-0000-000000000000', 'b0000000-0000-4000-8000-0000000000f7', 'authenticated', 'authenticated', 'wt-b@test.invalid');
insert into public.user_languages (user_id, language, level, target_level) values
  ('a0000000-0000-4000-8000-0000000000f7', 'ru', 'B2', 'C1'),
  ('a0000000-0000-4000-8000-0000000000f7', 'it', 'B1', 'B2'),
  ('b0000000-0000-4000-8000-0000000000f7', 'ru', 'B2', 'C1');
insert into public.week_topics (user_id, language, week_start, topic) values
  ('b0000000-0000-4000-8000-0000000000f7', 'ru', date_trunc('week', now() at time zone 'Europe/Paris')::date, 'sport'),
  ('a0000000-0000-4000-8000-0000000000f7', 'ru', date_trunc('week', now() at time zone 'Europe/Paris')::date - 7, 'histoire'),
  ('a0000000-0000-4000-8000-0000000000f7', 'ru', date_trunc('week', now() at time zone 'Europe/Paris')::date - 70, 'culture');

select throws_ok(
  $$insert into public.week_topics (user_id, language, week_start, topic)
    values ('a0000000-0000-4000-8000-0000000000f7', 'ru', date_trunc('week', now())::date + 1, 'sport')$$,
  '23514', null, 'a week starts on a Monday');

select set_config('request.jwt.claims',
  '{"sub": "a0000000-0000-4000-8000-0000000000f7", "role": "authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.week_topics), 2, 'the owner reads their rows only');
select throws_ok(
  $$insert into public.week_topics (user_id, language, week_start, topic)
    values ('a0000000-0000-4000-8000-0000000000f7', 'it', date_trunc('week', now())::date, 'sport')$$,
  '42501', null, 'the owner cannot insert directly');
select throws_ok($$update public.week_topics set topic = 'sport'$$, '42501', null, 'nor update directly');
select throws_ok($$delete from public.week_topics$$, '42501', null, 'nor delete directly');

select lives_ok($$select public.set_week_topic('ru', 'sport')$$, 'a subject is accepted');
select is(
  (select topic from public.week_topics where language = 'ru' and week_start = date_trunc('week', now() at time zone 'Europe/Paris')::date),
  'sport', 'it is stored for the current week');
select lives_ok($$select public.set_week_topic('ru', 'cinéma')$$, 'it can change during the week');
select is(
  (select array_agg(topic order by week_start) from public.week_topics where language = 'ru'),
  array['histoire', 'cinéma'], 'one row per week: replaced this week, kept last week, purged after 60 days');
select lives_ok($$select public.set_week_topic('it', null)$$, 'a surprise is a choice');
select is((select count(*)::int from public.week_topics where language = 'it' and topic is null), 1, 'it is stored without a subject');
select throws_ok($$select public.set_week_topic('es', 'sport')$$, 'P0002', null, 'a language the user does not study is refused');
select throws_ok($$select public.set_week_topic('ru', 'bricolage')$$, '23514', null, 'a subject outside the twelve domains is refused');

select set_config('request.jwt.claims',
  '{"sub": "b0000000-0000-4000-8000-0000000000f7", "role": "authenticated"}', true);
select is((select array_agg(topic) from public.week_topics), array['sport'], 'another user keeps their own choice');

reset role;
set local role anon;
select throws_ok($$select public.set_week_topic('ru', 'sport')$$, '42501', null, 'the anonymous role cannot call the function');
reset role;

delete from public.user_languages where user_id = 'a0000000-0000-4000-8000-0000000000f7' and language = 'it';
select is(
  (select count(*)::int from public.week_topics where user_id = 'a0000000-0000-4000-8000-0000000000f7' and language = 'it'),
  0, 'removing a language removes its choices');

select * from finish();
rollback;
