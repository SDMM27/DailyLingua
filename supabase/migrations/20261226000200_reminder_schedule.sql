-- Schedule of the daily reminder: the database calls /api/cron/reminders at the start of every hour
-- (pg_cron + pg_net). Not GitHub Actions: its schedules run hours late or are skipped, which a
-- mission survives (it is prepared when the app opens) but a reminder does not.
--
-- The address and the secret live in Supabase Vault, never in the repository. Until both exist
-- (local database, CI, before the set-up described in the README) the hourly job does nothing:
--   select vault.create_secret('https://<domain>', 'app_url');
--   select vault.create_secret('<CRON_SECRET>', 'cron_secret');

create extension if not exists pg_cron;
create extension if not exists pg_net;

create function public.call_reminders_route() returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  app_url text;
  cron_secret text;
begin
  select s.decrypted_secret into app_url from vault.decrypted_secrets s where s.name = 'app_url';
  select s.decrypted_secret into cron_secret from vault.decrypted_secrets s where s.name = 'cron_secret';
  if app_url is null or cron_secret is null then
    return;
  end if;
  perform net.http_get(
    url := rtrim(app_url, '/') || '/api/cron/reminders',
    headers := jsonb_build_object('Authorization', 'Bearer ' || cron_secret),
    timeout_milliseconds := 60000
  );
end;
$$;

revoke execute on function public.call_reminders_route() from public, anon, authenticated, service_role;

select cron.schedule('daily-reminders', '0 * * * *', 'select public.call_reminders_route()');
