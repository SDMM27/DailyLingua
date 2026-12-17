-- Recorded speaking (lot 3): the learner's consent and a usage log for the daily cap.
-- No audio is ever stored: the route streams it to the transcription provider and keeps nothing.
--
--  * profiles.speech_consent_at: when the learner agreed to send their voice for transcription;
--    null = never agreed or withdrawn. The owner may update it.
--  * speech_transcriptions: one row per transcription asked (failed ones too, so they count),
--    with the day in the learner's time zone and the audio length. Owner may read their rows and
--    set the length of their own rows; rows are never deleted by the client.
--  * claim_speech_transcription: reserves one slot of the daily cap atomically (per-user advisory
--    lock, count, insert), before the provider is called, so parallel requests cannot exceed it.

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
grant update (seconds) on public.speech_transcriptions to authenticated;
create policy "speech_transcriptions: owner reads" on public.speech_transcriptions
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy "speech_transcriptions: owner inserts" on public.speech_transcriptions
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "speech_transcriptions: owner sets the length" on public.speech_transcriptions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create function public.claim_speech_transcription(p_session_id uuid, p_used_on date, p_limit integer)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  uid constant uuid := (select auth.uid());
  claimed uuid;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  -- One claim at a time per user: the count and the insert cannot interleave.
  perform pg_advisory_xact_lock(hashtextextended('speech_transcriptions:' || uid::text, 0));
  if (select count(*) from public.speech_transcriptions t where t.user_id = uid and t.used_on = p_used_on) >= p_limit then
    return null;
  end if;
  insert into public.speech_transcriptions (user_id, session_id, used_on, seconds)
  values (uid, p_session_id, p_used_on, 0)
  returning id into claimed;
  return claimed;
end;
$$;

revoke execute on function public.claim_speech_transcription(uuid, date, integer) from public, anon;
grant execute on function public.claim_speech_transcription(uuid, date, integer) to authenticated;
