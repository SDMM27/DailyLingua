-- pgTAP tests for migration 20261226000100: push subscriptions and the users due for a reminder.
-- Run with `npm run db:test`. Everything is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

-- Reminder at 18:00 for all, reference instant 2030-05-10 (a Friday) 16:10 UTC = 18:10 in Paris.
--   e1 due · e2 mission finished · e3 mission started only (due) · e4 no device · e5 rest day
--   e6 Tokyo, already 01:10 the next day (not due) · e7 at 20:00 (not yet) · e8 at 15:00 (too late)
insert into auth.users (instance_id, id, aud, role, email)
select '00000000-0000-0000-0000-000000000000', ('a0000000-0000-4000-8000-0000000000e' || n)::uuid,
       'authenticated', 'authenticated', 'reminder' || n || '@test.invalid'
from generate_series(1, 8) n;

update public.profiles set time_zone = 'Europe/Paris' where id::text like 'a0000000-0000-4000-8000-0000000000e_';
select is((select reminder_time from public.profiles where id = 'a0000000-0000-4000-8000-0000000000e1'), '18:00'::time,
  'the default hour is 18:00');
update public.profiles set time_zone = 'Asia/Tokyo' where id = 'a0000000-0000-4000-8000-0000000000e6';
update public.profiles set reminder_time = '20:00' where id = 'a0000000-0000-4000-8000-0000000000e7';
update public.profiles set reminder_time = '15:00' where id = 'a0000000-0000-4000-8000-0000000000e8';

insert into public.user_languages (user_id, language, level, target_level, days)
select id, 'ru', 'B2', 'C1',
       case when id = 'a0000000-0000-4000-8000-0000000000e5' then '{1,2}'::smallint[] else '{1,2,3,4,5,6,7}'::smallint[] end
from public.profiles where id::text like 'a0000000-0000-4000-8000-0000000000e_';

insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
select id, 'https://push.test/' || right(id::text, 2), 'key', 'auth' from public.profiles
where id::text like 'a0000000-0000-4000-8000-0000000000e_' and id <> 'a0000000-0000-4000-8000-0000000000e4';

insert into public.missions (user_id, mission_date, budget_minutes, status, generated_at, started_at, completed_at) values
  ('a0000000-0000-4000-8000-0000000000e2', '2030-05-10', 30, 'ready', '2030-05-10 05:00+00', '2030-05-10 06:00+00', '2030-05-10 07:00+00'),
  ('a0000000-0000-4000-8000-0000000000e3', '2030-05-10', 30, 'ready', '2030-05-10 05:00+00', '2030-05-10 06:00+00', null);

-- The owner -----------------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub": "a0000000-0000-4000-8000-0000000000e1", "role": "authenticated"}', true);
set local role authenticated;
select is((select array_agg(endpoint) from public.push_subscriptions), array['https://push.test/e1'], 'only their own devices are visible');
select throws_ok($$select auth from public.push_subscriptions$$, '42501', null, 'the keys cannot be read');
select throws_ok(
  $$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
    values ('a0000000-0000-4000-8000-0000000000e2', 'https://push.test/x', 'k', 'a')$$,
  '42501', null, 'no direct insert');
select throws_ok($$select * from public.claim_due_reminders()$$, '42501', null, 'a user cannot claim reminders');
select throws_ok($$select public.call_reminders_route()$$, '42501', null, 'a user cannot trigger the call');
select throws_ok($$update public.profiles set reminder_sent_on = null$$, '42501', null, 'a user cannot reset the last reminder');
select lives_ok($$update public.profiles set reminder_time = '18:00'$$, 'the owner chooses the hour');
select throws_ok($$select public.save_push_subscription('http://push.test/x', 'k', 'a')$$, '23514', null, 'https only');
select lives_ok($$select public.save_push_subscription('https://push.test/new', 'k', 'a')$$, 'a device is added');
select lives_ok($$delete from public.push_subscriptions where endpoint = 'https://push.test/new'$$, 'a device is removed');
reset role;

-- The job -------------------------------------------------------------------------------------

set local role service_role;
create temporary table claimed on commit drop as
  select * from public.claim_due_reminders('2030-05-10 16:10+00') where endpoint like 'https://push.test/%';
select is((select array_agg(endpoint order by endpoint) from claimed),
  array['https://push.test/e1', 'https://push.test/e3'],
  'due: hour passed, worked day, mission not finished, a device, still in the window');
select is((select count(*)::int from public.claim_due_reminders('2030-05-10 17:10+00') where endpoint like 'https://push.test/%'), 0,
  'one reminder a day');
select is((select array_agg(endpoint) from public.claim_due_reminders('2030-05-10 18:07+00') where endpoint like 'https://push.test/%'),
  array['https://push.test/e7'], 'a later hour comes in its turn');
select is((select reminder_sent_on from public.profiles where id = 'a0000000-0000-4000-8000-0000000000e1'), '2030-05-10'::date,
  'the local day is recorded');
select ok(exists (select 1 from public.claim_due_reminders('2030-05-11 16:10+00') where endpoint = 'https://push.test/e1'),
  'due again the next day');
select lives_ok($$insert into public.cron_runs (job) values ('reminders')$$, 'the run can be logged');
reset role;

-- The hourly call ------------------------------------------------------------------------------

select is((select schedule from cron.job where jobname = 'daily-reminders'), '0 * * * *', 'scheduled every hour');
select lives_ok($$select public.call_reminders_route()$$, 'without the Vault secrets, the call does nothing');

-- A browser that changes account, and the cap -------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub": "a0000000-0000-4000-8000-0000000000e4", "role": "authenticated"}', true);
set local role authenticated;
select lives_ok($$select public.save_push_subscription('https://push.test/e1', 'k2', 'a2')$$, 'the same browser, another account');
select is((select count(*)::int from public.push_subscriptions), 1, 'the device now belongs to that account');
do $$ begin
  for n in 1..11 loop perform public.save_push_subscription('https://push.test/many' || n, 'k', 'a'); end loop;
end $$;
select is((select count(*)::int from public.push_subscriptions), 10, 'at most 10 devices');
select ok(exists (select 1 from public.push_subscriptions where endpoint = 'https://push.test/many11'), 'the newest are kept');
reset role;

select * from finish();
rollback;
