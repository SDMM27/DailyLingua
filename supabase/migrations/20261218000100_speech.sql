-- Recorded speaking (lot 3): the learner's consent and a usage log for the daily cap.
-- No audio is ever stored: the route streams it to the transcription provider and keeps nothing.
--
--  * profiles.speech_consent_at: when the learner agreed to send their voice for transcription;
--    null = never agreed or withdrawn. The owner may update it.
--  * speech_transcriptions: one row per transcription asked (failed ones too, so they count),
--    with the day in the learner's time zone and the audio length. Owner may read and insert
--    their own rows only; rows are never updated or deleted by the client.

alter table public.profiles add column speech_consent_at timestamptz;
grant update (speech_consent_at) on public.profiles to authenticated;

create table public.speech_transcriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid references public.mission_sessions (id) on delete set null,
  used_on date not null,
  seconds integer not null check (seconds between 0 and 600),
  created_at timestamptz not null default now()
);

create index speech_transcriptions_user_day on public.speech_transcriptions (user_id, used_on);

alter table public.speech_transcriptions enable row level security;

grant select, insert on public.speech_transcriptions to authenticated;
create policy "speech_transcriptions: owner reads" on public.speech_transcriptions
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy "speech_transcriptions: owner inserts" on public.speech_transcriptions
  for insert to authenticated
  with check (user_id = (select auth.uid()));
