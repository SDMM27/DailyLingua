-- Schema `app`: the Grammaire and Alphabet screens record progress through two client-callable functions.
-- Authenticated users can only SELECT on app.card; every write goes through these, which act on auth.uid() (never on an
-- identifier received for the owner), validate their input and call app.mark_active like the other write functions of
-- the schema. Additive: nothing existing is changed.
--
-- A grammar sheet is « terminée » when the learner has a `grammar` card whose ref is the point id (the old app's grammar
-- cards were migrated that way). A letter is « vue » when the learner has a `script` card whose ref is that letter in
-- lower case (the migrated script cards carry a letter-group id instead; the screens read both). Whether the point or
-- the letter exists is curated content the database does not know: only the shape and the length are validated.
-- Errors: 28000 no signed-in user; 22023 invalid input.

-- Records that the caller finished the exercises of a grammar point: inserts the grammar card if absent, new and due
-- tomorrow so that the point enters the spaced review; an existing card is left untouched (its review history is kept).
-- Returns true when the card was created.
create function app.finish_grammar_sheet(p_language text, p_ref text) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid constant uuid := (select auth.uid());
  v_inserted integer;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_language is null or not exists (select 1 from app.language l where l.code = p_language) then
    raise exception 'unknown language' using errcode = '22023';
  end if;
  if p_ref is null or char_length(p_ref) > 80
     or p_ref !~ '^[a-z]{2,3}-(a1|a2|b1|b2|c1|c2)-[a-z0-9]+(-[a-z0-9]+)*$'
     or split_part(p_ref, '-', 1) <> p_language then
    raise exception 'invalid grammar point id' using errcode = '22023';
  end if;

  insert into app.card (user_id, language, kind, ref, front, state, due_at, source)
  values (uid, p_language, 'grammar', p_ref, p_ref, 'new', now() + interval '1 day', 'manual')
  on conflict (user_id, language, kind, ref) where ref is not null and deleted_at is null do nothing;
  get diagnostics v_inserted = row_count;

  perform app.mark_active(uid);
  return v_inserted > 0;
end;
$$;

-- Records that the caller practised these letters (lower case, one character each, 1 to 20 distinct): inserts a script
-- card per letter not seen yet, new and due tomorrow. Letters already seen are left untouched. Returns how many were
-- created.
create function app.mark_letters_seen(p_language text, p_letters text[]) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid constant uuid := (select auth.uid());
  v_inserted integer;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_language is null or not exists (select 1 from app.language l where l.code = p_language) then
    raise exception 'unknown language' using errcode = '22023';
  end if;
  if p_letters is null or coalesce(cardinality(p_letters), 0) not between 1 and 20 then
    raise exception 'letters must be 1 to 20 items' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(p_letters) as l(letter)
    where l.letter is null or btrim(l.letter) <> l.letter or char_length(l.letter) not between 1 and 4
  ) then
    raise exception 'each letter must be 1 to 4 characters, without surrounding spaces' using errcode = '22023';
  end if;
  if (select count(distinct letter) from unnest(p_letters) as l(letter)) <> cardinality(p_letters) then
    raise exception 'letters must be distinct' using errcode = '22023';
  end if;

  insert into app.card (user_id, language, kind, ref, front, state, due_at, source)
  select uid, p_language, 'script', l.letter, l.letter, 'new', now() + interval '1 day', 'manual'
  from unnest(p_letters) as l(letter)
  on conflict (user_id, language, kind, ref) where ref is not null and deleted_at is null do nothing;
  get diagnostics v_inserted = row_count;

  perform app.mark_active(uid);
  return v_inserted;
end;
$$;

revoke execute on function app.finish_grammar_sheet(text, text) from public, anon;
grant execute on function app.finish_grammar_sheet(text, text) to authenticated;
revoke execute on function app.mark_letters_seen(text, text[]) from public, anon;
grant execute on function app.mark_letters_seen(text, text[]) to authenticated;
