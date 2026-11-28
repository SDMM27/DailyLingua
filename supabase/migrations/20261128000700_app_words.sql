-- Schema `app`: the vocabulary screen (Lire > Mots) writes words and pauses lists through three client-callable
-- functions. Authenticated users can only SELECT on app.card and app.card_list; every write goes through these,
-- which act on auth.uid() (never on an identifier received for the owner), validate their input and call
-- app.mark_active like the other write functions of the schema. Additive: nothing existing is changed.
-- Errors: 28000 no signed-in user; 22023 invalid input; P0002 the word or the list is not the caller's.

-- Creates a word (p_id null) or edits one of the caller's non-deleted words. A new word is due now. The language
-- of an existing word never changes. p_list_id must be a list of the caller in the same language, or null.
create function app.save_word(
  p_id uuid,
  p_language text,
  p_term text,
  p_translation text,
  p_example text,
  p_list_id uuid default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid constant uuid := (select auth.uid());
  v_term text := btrim(p_term);
  v_translation text := btrim(p_translation);
  v_example text := nullif(btrim(coalesce(p_example, '')), '');
  v_language text := p_language;
  v_id uuid;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if v_term is null or char_length(v_term) not between 1 and 120 then
    raise exception 'term must be 1 to 120 characters' using errcode = '22023';
  end if;
  if v_translation is null or char_length(v_translation) not between 1 and 300 then
    raise exception 'translation must be 1 to 300 characters' using errcode = '22023';
  end if;
  if v_example is not null and char_length(v_example) > 500 then
    raise exception 'example must be 500 characters at most' using errcode = '22023';
  end if;

  if p_id is not null then
    select c.language into v_language from app.card c
    where c.id = p_id and c.user_id = uid and c.kind = 'word' and c.deleted_at is null
    for update;
    if not found then
      raise exception 'word not found' using errcode = 'P0002';
    end if;
  elsif v_language is null or not exists (select 1 from app.language l where l.code = v_language) then
    raise exception 'unknown language' using errcode = '22023';
  end if;

  if p_list_id is not null and not exists (
    select 1 from app.card_list l where l.id = p_list_id and l.user_id = uid and l.language = v_language
  ) then
    raise exception 'list not found' using errcode = '22023';
  end if;

  if p_id is not null then
    update app.card
    set front = v_term, back = v_translation, context = v_example, list_id = p_list_id
    where id = p_id and user_id = uid
    returning id into v_id;
  else
    insert into app.card (user_id, language, kind, front, back, back_language, context, list_id, state, due_at, source)
    values (uid, v_language, 'word', v_term, v_translation,
            (select p.native_language from app.profile p where p.user_id = uid),
            v_example, p_list_id, 'new', now(), 'manual')
    returning id into v_id;
  end if;

  perform app.mark_active(uid);
  return v_id;
end;
$$;

-- Removes one of the caller's words: a soft delete (deleted_at), the journals keep their rows.
create function app.delete_word(p_id uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid constant uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  update app.card set deleted_at = now()
  where id = p_id and user_id = uid and kind = 'word' and deleted_at is null;
  if not found then
    raise exception 'word not found' using errcode = 'P0002';
  end if;
  perform app.mark_active(uid);
end;
$$;

-- Pauses (false) or resumes (true) one of the caller's lists. The words of a paused list are not due.
create function app.set_list_active(p_list_id uuid, p_active boolean) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid constant uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_active is null then
    raise exception 'active must be true or false' using errcode = '22023';
  end if;
  update app.card_list set active = p_active where id = p_list_id and user_id = uid;
  if not found then
    raise exception 'list not found' using errcode = 'P0002';
  end if;
  perform app.mark_active(uid);
end;
$$;

revoke execute on function app.save_word(uuid, text, text, text, text, uuid) from public, anon;
grant execute on function app.save_word(uuid, text, text, text, text, uuid) to authenticated;
revoke execute on function app.delete_word(uuid) from public, anon;
grant execute on function app.delete_word(uuid) to authenticated;
revoke execute on function app.set_list_active(uuid, boolean) from public, anon;
grant execute on function app.set_list_active(uuid, boolean) to authenticated;
