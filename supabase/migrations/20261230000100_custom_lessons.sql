-- « Leçon sur mesure »: a lesson written by the language model on a subject chosen by the learner.
--
-- Rows are created and filled by the server only (service role), through claim_custom_lesson, because
-- each lesson costs money. The owner reads theirs and may only write their opinion and the end date.

create table public.custom_lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  language text not null references public.languages (code),
  level text not null check (level in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  subject text not null check (char_length(btrim(subject)) between 2 and 120),
  status text not null default 'preparing' check (status in ('preparing', 'ready', 'failed')),
  -- What the server is doing while the lesson is preparing.
  step text not null default 'sources' check (step in ('sources', 'writing', 'checking', 'illustrating')),
  lesson jsonb,
  opinion text check (char_length(opinion) <= 4000),
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'ready' or lesson is not null)
);

create index custom_lessons_user_idx on public.custom_lessons (user_id, created_at desc);

alter table public.custom_lessons enable row level security;

revoke all on public.custom_lessons from anon, authenticated;
grant select on public.custom_lessons to authenticated;
grant update (opinion, finished_at) on public.custom_lessons to authenticated;
grant select, insert, update, delete on public.custom_lessons to service_role;

create policy "custom_lessons: owner reads" on public.custom_lessons
  for select to authenticated using (user_id = (select auth.uid()));
create policy "custom_lessons: owner answers" on public.custom_lessons
  for update to authenticated
  using (user_id = (select auth.uid()) and status = 'ready')
  with check (user_id = (select auth.uid()));

-- One row per lesson paid for, kept when the lesson or the account is deleted (no link to a person),
-- so that deleting does not give credit back.
create table public.custom_lesson_usage (
  lesson_id uuid primary key,
  created_at timestamptz not null default now(),
  cost_usd numeric(8, 4)
);

alter table public.custom_lesson_usage enable row level security;
revoke all on public.custom_lesson_usage from anon, authenticated;
grant select, insert, update, delete on public.custom_lesson_usage to service_role;

-- Reserves a lesson and returns its id, or 'busy' (the user already has one being written) or 'limit'
-- (all users together created p_cap lessons this calendar month, UTC, or this user asked for ten in a day). The lock makes it atomic.
create function public.claim_custom_lesson(
  p_user_id uuid,
  p_language text,
  p_level text,
  p_subject text,
  p_cap integer
) returns text
language plpgsql
set search_path = ''
as $$
declare
  new_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('claim_custom_lesson'));

  -- The server stops working on a lesson after five minutes.
  update public.custom_lessons set status = 'failed'
  where user_id = p_user_id and status = 'preparing' and created_at < now() - interval '6 minutes';

  if exists (select 1 from public.custom_lessons where user_id = p_user_id and status = 'preparing') then
    return 'busy';
  end if;
  -- Failed attempts cost a little too: ten lessons asked for in a day is enough for anyone.
  if (select count(*) from public.custom_lessons
      where user_id = p_user_id and created_at > now() - interval '24 hours') >= 10 then
    return 'limit';
  end if;
  if (select count(*) from public.custom_lesson_usage
      where created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc') >= p_cap then
    return 'limit';
  end if;

  insert into public.custom_lessons (user_id, language, level, subject)
  values (p_user_id, p_language, p_level, p_subject)
  returning id into new_id;
  insert into public.custom_lesson_usage (lesson_id) values (new_id);
  return new_id::text;
end;
$$;

revoke execute on function public.claim_custom_lesson(uuid, text, text, text, integer) from public, anon, authenticated;
grant execute on function public.claim_custom_lesson(uuid, text, text, text, integer) to service_role;
