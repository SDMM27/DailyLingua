-- pgTAP tests for migration 20261230000100: lessons are private, written by the server only, and
-- claims respect the monthly cap. Run with `npm run db:test`. Everything is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-0000000000ee', 'authenticated', 'authenticated', 'cl-a@test.invalid'),
  ('00000000-0000-0000-0000-000000000000', 'b0000000-0000-4000-8000-0000000000ee', 'authenticated', 'authenticated', 'cl-b@test.invalid');

-- Claims (service role) -------------------------------------------------------------------------
delete from public.custom_lesson_usage;
set local role service_role;

select matches(public.claim_custom_lesson('a0000000-0000-4000-8000-0000000000ee', 'ru', 'B2', 'Napoléon', 2),
  '^[0-9a-f-]{36}$', 'a claim returns the id of the lesson');
select is(public.claim_custom_lesson('a0000000-0000-4000-8000-0000000000ee', 'ru', 'B2', 'Pouchkine', 2),
  'busy', 'one lesson at a time');
update public.custom_lessons set status = 'ready', lesson = '{"title": "T"}'
  where user_id = 'a0000000-0000-4000-8000-0000000000ee';
select matches(public.claim_custom_lesson('b0000000-0000-4000-8000-0000000000ee', 'it', 'B1', 'Pompéi', 2),
  '^[0-9a-f-]{36}$', 'another user can claim too');
select is(public.claim_custom_lesson('a0000000-0000-4000-8000-0000000000ee', 'ru', 'B2', 'Pouchkine', 2),
  'limit', 'the cap counts the lessons of all users');
update public.custom_lessons set created_at = now() - interval '10 minutes'
  where user_id = 'b0000000-0000-4000-8000-0000000000ee';
select matches(public.claim_custom_lesson('b0000000-0000-4000-8000-0000000000ee', 'it', 'B1', 'Fellini', 3),
  '^[0-9a-f-]{36}$', 'an abandoned lesson does not block the next one');
select is((select status from public.custom_lessons where subject = 'Pompéi'), 'failed', 'it is marked as failed');
update public.custom_lesson_usage set created_at = now() - interval '40 days';
update public.custom_lessons set status = 'failed' where subject = 'Fellini';
insert into public.custom_lessons (user_id, language, level, subject, status)
  select 'b0000000-0000-4000-8000-0000000000ee', 'it', 'B1', 'Essai', 'failed' from generate_series(1, 8);
select is(public.claim_custom_lesson('b0000000-0000-4000-8000-0000000000ee', 'it', 'B1', 'Encore', 25),
  'limit', 'ten lessons a day for one user');
select matches(public.claim_custom_lesson('a0000000-0000-4000-8000-0000000000ee', 'ru', 'B2', 'Tolstoï', 1),
  '^[0-9a-f-]{36}$', 'the lessons of the past months do not count');
reset role;

-- User A ----------------------------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub": "a0000000-0000-4000-8000-0000000000ee", "role": "authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.custom_lessons), 2, 'A sees only their own lessons');
select lives_ok($$update public.custom_lessons set opinion = 'Да', finished_at = now() where subject = 'Napoléon'$$,
  'A can give their opinion');
select is((select opinion from public.custom_lessons where subject = 'Napoléon'), 'Да', 'and it is kept');
select throws_ok($$update public.custom_lessons set lesson = '{}'$$, '42501', null, 'A cannot rewrite a lesson');
select throws_ok(
  $$insert into public.custom_lessons (user_id, language, level, subject)
    values ('a0000000-0000-4000-8000-0000000000ee', 'ru', 'B2', 'Gratuit')$$,
  '42501', null, 'nor create one directly');
select throws_ok(
  $$select public.claim_custom_lesson('a0000000-0000-4000-8000-0000000000ee', 'ru', 'B2', 'Gratuit', 99)$$,
  '42501', null, 'nor claim one');
select throws_ok($$select * from public.custom_lesson_usage$$, '42501', null, 'nor read the usage');

-- User B ----------------------------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub": "b0000000-0000-4000-8000-0000000000ee", "role": "authenticated"}', true);
update public.custom_lessons set opinion = 'Piraté' where subject = 'Napoléon';
select is((select count(*)::int from public.custom_lessons where subject = 'Napoléon'), 0, 'B does not see the lessons of A');
reset role;
select is((select opinion from public.custom_lessons where subject = 'Napoléon'), 'Да', 'nor change them');

select * from finish();
rollback;
