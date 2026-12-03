-- Progress in the units of the beginner path (ported from the rewrite's app.unit_progress).
--
-- The units are curated content versioned in the repository (src/lib/units); a row remembers which
-- steps of a unit a learner validated, the best test score and when the test was first passed.
-- Same ownership model as grammar_cards: deleting the account deletes the rows. The app grades the
-- test again on the server before recording it (src/lib/domain/units.ts).

create table public.unit_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Stable id "<lang>-<a0|a1>-<nn>-<slug>"; not a foreign key, the units live in the code.
  unit_id text not null check (unit_id ~ '^[a-z]{2}-(a0|a1)-[0-9]{2}-[a-z0-9-]{2,40}$'),
  language text not null references public.languages (code),
  -- Validated steps: {"l1:dialogue": "<timestamptz>", ...}.
  steps jsonb not null default '{}'::jsonb check (jsonb_typeof(steps) = 'object'),
  best_score smallint check (best_score between 0 and 10),
  test_attempts integer not null default 0 check (test_attempts >= 0),
  passed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, unit_id),
  check (starts_with(unit_id, language || '-'))
);

create trigger unit_progress_set_updated_at
  before update on public.unit_progress
  for each row execute function public.set_updated_at();

alter table public.unit_progress enable row level security;

grant select, insert, update, delete on public.unit_progress to authenticated;
create policy "unit_progress: owner full access" on public.unit_progress
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
