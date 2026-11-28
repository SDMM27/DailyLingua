begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, email) values
  ('d0000000-0000-4000-8000-0000000000a1', 'arch-a@example.test'),
  ('d0000000-0000-4000-8000-0000000000a2', 'arch-b@example.test');
insert into app.legacy_record (legacy_table, legacy_id, user_id, payload) values
  ('missions', 'm1', 'd0000000-0000-4000-8000-0000000000a1', '{"mission_date": "2026-10-12", "completed_at": "2026-10-12T18:00:00Z", "secret": "x"}'),
  ('missions', 'm2', 'd0000000-0000-4000-8000-0000000000a1', '{"mission_date": "2026-10-03", "completed_at": null}'),
  ('feedback', 'f1', 'd0000000-0000-4000-8000-0000000000a1', '{"message": "private"}'),
  ('missions', 'm3', 'd0000000-0000-4000-8000-0000000000a2', '{"mission_date": "2026-10-01"}');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "d0000000-0000-4000-8000-0000000000a1", "role": "authenticated"}', true);

select results_eq(
  'select legacy_id, mission_day, completed from app.archived_missions()',
  $$values ('m1'::text, '2026-10-12'::date, true), ('m2'::text, '2026-10-03'::date, false)$$,
  'the caller sees only their own missions, newest first, day and completion only');
select throws_ok('select * from app.legacy_record', '42501', null, 'legacy_record stays closed to clients');

select set_config('request.jwt.claims', '{"sub": "d0000000-0000-4000-8000-0000000000a2", "role": "authenticated"}', true);
select is((select count(*)::int from app.archived_missions()), 1, 'another user sees only theirs');

reset role;
set local role anon;
select throws_ok('select * from app.archived_missions()', '42501', null, 'anon cannot call it');

select * from finish();
rollback;
