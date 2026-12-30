-- « Mes passions »: what the learner loves, in their own words, and the lesson ideas drawn from it.
--
-- The learner owns their passions. The ideas are written by the server only (service role), through
-- claim_lesson_ideas, because each request to the language model costs money.

create table public.passions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  label text not null check (label = btrim(label) and char_length(label) between 2 and 80),
  created_at timestamptz not null default now()
);

create unique index passions_user_label_idx on public.passions (user_id, lower(label));

alter table public.passions enable row level security;
revoke all on public.passions from anon, authenticated;
grant select, delete on public.passions to authenticated;
grant insert (user_id, label), update (label) on public.passions to authenticated;
grant select, insert, update, delete on public.passions to service_role;

create policy "passions: owner reads" on public.passions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "passions: owner adds" on public.passions
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "passions: owner edits" on public.passions
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "passions: owner removes" on public.passions
  for delete to authenticated using (user_id = (select auth.uid()));

-- The latest ideas of each language, with the passions they were drawn from (to know when they are out of date).
create table public.lesson_ideas (
  user_id uuid not null references public.profiles (id) on delete cascade,
  language text not null references public.languages (code),
  passions text[] not null,
  ideas jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, language)
);

alter table public.lesson_ideas enable row level security;
revoke all on public.lesson_ideas from anon, authenticated;
grant select, delete on public.lesson_ideas to authenticated;
grant select, insert, update, delete on public.lesson_ideas to service_role;

create policy "lesson_ideas: owner reads" on public.lesson_ideas
  for select to authenticated using (user_id = (select auth.uid()));

create policy "lesson_ideas: owner removes" on public.lesson_ideas
  for delete to authenticated using (user_id = (select auth.uid()));

-- One row per request to the model, kept without a link to a person once the account is deleted.
create table public.lesson_idea_requests (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index lesson_idea_requests_user_idx on public.lesson_idea_requests (user_id, created_at desc);
create index lesson_idea_requests_created_idx on public.lesson_idea_requests (created_at);

alter table public.lesson_idea_requests enable row level security;
revoke all on public.lesson_idea_requests from anon, authenticated;
grant select, insert, update, delete on public.lesson_idea_requests to service_role;

-- Counts a request for ideas; false when this user made p_daily of them in 24 hours, or all users
-- together p_monthly this calendar month (UTC). The lock makes it atomic.
create function public.claim_lesson_ideas(p_user_id uuid, p_daily integer, p_monthly integer) returns boolean
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('claim_lesson_ideas'));
  if (select count(*) from public.lesson_idea_requests
      where user_id = p_user_id and created_at > now() - interval '24 hours') >= p_daily then
    return false;
  end if;
  if (select count(*) from public.lesson_idea_requests
      where created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc') >= p_monthly then
    return false;
  end if;
  insert into public.lesson_idea_requests (user_id) values (p_user_id);
  return true;
end;
$$;

revoke execute on function public.claim_lesson_ideas(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_lesson_ideas(uuid, integer, integer) to service_role;

-- « Encore comme ça » or « Pas pour moi », given at the end of a lesson.
alter table public.custom_lessons add column feedback text check (feedback in ('more', 'not_for_me'));
grant update (feedback) on public.custom_lessons to authenticated;
