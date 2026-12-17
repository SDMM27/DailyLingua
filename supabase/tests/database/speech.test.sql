-- pgTAP tests for migration 20261218000100: speech consent and the transcription log.
-- Run with `npm run db:test`. Everything is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-0000000000f1', 'authenticated', 'authenticated', 'speech1@test.invalid'),
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-0000000000f2', 'authenticated', 'authenticated', 'speech2@test.invalid');

-- A row of the other user, written as the table owner.
insert into public.speech_transcriptions (user_id, used_on, seconds)
  values ('a0000000-0000-4000-8000-0000000000f2', '2026-12-18', 30);

select set_config('request.jwt.claims',
  '{"sub": "a0000000-0000-4000-8000-0000000000f1", "role": "authenticated"}', true);
set local role authenticated;

select is((select speech_consent_at from public.profiles), null, 'no consent by default');
select lives_ok($$update public.profiles set speech_consent_at = now()$$, 'the owner can give consent');

select lives_ok(
  $$insert into public.speech_transcriptions (user_id, used_on, seconds)
    values ('a0000000-0000-4000-8000-0000000000f1', '2026-12-18', 42)$$,
  'the owner logs a transcription');
select is((select count(*)::int from public.speech_transcriptions), 1, 'only their own rows are visible');

select throws_ok(
  $$insert into public.speech_transcriptions (user_id, used_on, seconds)
    values ('a0000000-0000-4000-8000-0000000000f2', '2026-12-18', 10)$$,
  '42501', null, 'cannot log for someone else');
select throws_ok(
  $$insert into public.speech_transcriptions (user_id, used_on, seconds)
    values ('a0000000-0000-4000-8000-0000000000f1', '2026-12-18', 601)$$,
  '23514', null, 'more than 600 seconds is refused');
select throws_ok($$delete from public.speech_transcriptions$$, '42501', null, 'rows cannot be deleted by the client');

select isnt(public.claim_speech_transcription(null, '2026-12-19', 2), null, 'a slot is claimed under the cap');
select isnt(public.claim_speech_transcription(null, '2026-12-19', 2), null, 'a second slot is claimed');
select is(public.claim_speech_transcription(null, '2026-12-19', 2), null, 'no slot past the cap');
select lives_ok(
  $$update public.speech_transcriptions set seconds = 30 where used_on = '2026-12-19'$$,
  'the owner sets the length of their transcriptions');

select * from finish();
rollback;
