-- pgTAP tests for migration 20261231000100: passions belong to the learner, ideas are written by the
-- server only, and requests respect their limits. Run with `npm run db:test`. Everything is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-0000000000dd', 'authenticated', 'authenticated', 'pa-a@test.invalid'),
  ('00000000-0000-0000-0000-000000000000', 'b0000000-0000-4000-8000-0000000000dd', 'authenticated', 'authenticated', 'pa-b@test.invalid');

-- Limits (service role) -------------------------------------------------------------------------
delete from public.lesson_idea_requests;
set local role service_role;
select ok(public.claim_lesson_ideas('a0000000-0000-4000-8000-0000000000dd', 2, 3), 'a first request is accepted');
select ok(public.claim_lesson_ideas('a0000000-0000-4000-8000-0000000000dd', 2, 3), 'and a second one');
select ok(not public.claim_lesson_ideas('a0000000-0000-4000-8000-0000000000dd', 2, 3), 'not above the daily limit');
select ok(public.claim_lesson_ideas('b0000000-0000-4000-8000-0000000000dd', 2, 3), 'another user has their own limit');
select ok(not public.claim_lesson_ideas('b0000000-0000-4000-8000-0000000000dd', 2, 3), 'the monthly cap counts all users');
insert into public.lesson_ideas (user_id, language, passions, ideas)
  values ('a0000000-0000-4000-8000-0000000000dd', 'it', '{Napoléon}', '[]');
insert into public.custom_lessons (user_id, language, level, subject, status, lesson)
  values ('a0000000-0000-4000-8000-0000000000dd', 'it', 'B1', 'Pompéi', 'ready', '{"title": "T"}');
reset role;

-- User A ----------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-0000000000dd", "role": "authenticated"}', true);
set local role authenticated;
select lives_ok($$insert into public.passions (user_id, label) values ('a0000000-0000-4000-8000-0000000000dd', 'Napoléon')$$, 'A adds a passion');
select throws_ok($$insert into public.passions (user_id, label) values ('a0000000-0000-4000-8000-0000000000dd', 'napoléon')$$, '23505', null, 'not twice');
select throws_ok($$insert into public.passions (user_id, label) values ('a0000000-0000-4000-8000-0000000000dd', ' x ')$$, '23514', null, 'nor an empty one');
select throws_ok($$insert into public.passions (user_id, label) values ('b0000000-0000-4000-8000-0000000000dd', 'Piraté')$$, '42501', null, 'nor for someone else');
select lives_ok($$update public.passions set label = 'Napoléon à Elbe'$$, 'A can reword it');
select is((select count(*)::int from public.lesson_ideas), 1, 'A reads their ideas');
select throws_ok($$update public.lesson_ideas set ideas = '[]'$$, '42501', null, 'but cannot write them');
select throws_ok($$select * from public.lesson_idea_requests$$, '42501', null, 'nor read the requests');
select throws_ok($$select public.claim_lesson_ideas('a0000000-0000-4000-8000-0000000000dd', 99, 99)$$, '42501', null, 'nor claim one');
select lives_ok($$update public.custom_lessons set feedback = 'more'$$, 'A says what they thought of a lesson');
select throws_ok($$update public.custom_lessons set feedback = 'bof'$$, '23514', null, 'with a known answer');

-- User B ----------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-0000000000dd", "role": "authenticated"}', true);
select is((select count(*)::int from public.passions), 0, 'B does not see the passions of A');
select is((select count(*)::int from public.lesson_ideas), 0, 'nor their ideas');
delete from public.passions;
delete from public.lesson_ideas;
update public.custom_lessons set feedback = 'not_for_me';
reset role;
select is((select label from public.passions where user_id = 'a0000000-0000-4000-8000-0000000000dd'), 'Napoléon à Elbe', 'nor remove them');
select is((select count(*)::int from public.lesson_ideas where user_id = 'a0000000-0000-4000-8000-0000000000dd'), 1, 'nor remove their ideas');
select is((select feedback from public.custom_lessons where subject = 'Pompéi' and user_id = 'a0000000-0000-4000-8000-0000000000dd'), 'more', 'nor answer for A');

select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-0000000000dd", "role": "authenticated"}', true);
set local role authenticated;
delete from public.lesson_ideas;
select is((select count(*)::int from public.lesson_ideas), 0, 'A can remove their own ideas');
reset role;

select * from finish();
rollback;
