-- pgTAP tests for migration 20261217000100: profiles.music_styles.
-- Run with `npm run db:test`. Everything is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-0000000000e1', 'authenticated', 'authenticated', 'music@test.invalid');

select set_config('request.jwt.claims',
  '{"sub": "a0000000-0000-4000-8000-0000000000e1", "role": "authenticated"}', true);
set local role authenticated;

select is((select music_styles from public.profiles), '{}'::text[], 'no style by default');

select lives_ok($$update public.profiles set music_styles = '{rock,pop}'$$, 'the owner can choose styles');
select is((select music_styles from public.profiles), '{rock,pop}'::text[], 'the styles are saved');

select throws_ok($$update public.profiles set music_styles = '{jazz}'$$, '23514', null, 'an unknown style is refused');
select throws_ok($$update public.profiles set music_styles = '{rock,rock}'$$, '23514', null, 'a style twice is refused');

select lives_ok(
  $$select public.save_preferences(30, null, null, 'matched', '07:00', 'Europe/Paris',
    '[{"language": "ru", "level": "B2", "target_level": "C1", "focus": "", "weight": 20}]')$$,
  'save_preferences still works');
select is((select music_styles from public.profiles), '{rock,pop}'::text[], 'save_preferences keeps the styles');

select * from finish();
rollback;
