-- pgTAP tests for the vocabulary functions (20261128000700): app.save_word, app.delete_word, app.set_list_active.
-- The owner can save, edit, delete and pause; another user cannot; the input is validated.
-- Run with `npm run db:test`. Everything is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-0000000000c7', 'authenticated', 'authenticated', 'w-a@test.invalid'),
  ('00000000-0000-0000-0000-000000000000', 'b0000000-0000-4000-8000-0000000000c7', 'authenticated', 'authenticated', 'w-b@test.invalid');
insert into app.card_list (id, user_id, language, name) values
  ('a1000000-0000-4000-8000-0000000000c7', 'a0000000-0000-4000-8000-0000000000c7', 'it', 'Voyage'),
  ('a2000000-0000-4000-8000-0000000000c7', 'a0000000-0000-4000-8000-0000000000c7', 'es', 'Viaje'),
  ('b1000000-0000-4000-8000-0000000000c7', 'b0000000-0000-4000-8000-0000000000c7', 'it', 'Autre');

-- Access --------------------------------------------------------------------------------------------------------

select ok(prosecdef and proconfig = array['search_path=""'], 'save_word is security definer with an empty search_path')
  from pg_proc where oid = 'app.save_word(uuid, text, text, text, text, uuid)'::regprocedure;
select ok(has_function_privilege('authenticated', 'app.save_word(uuid, text, text, text, text, uuid)', 'execute')
  and has_function_privilege('authenticated', 'app.delete_word(uuid)', 'execute')
  and has_function_privilege('authenticated', 'app.set_list_active(uuid, boolean)', 'execute')
  and not has_function_privilege('anon', 'app.save_word(uuid, text, text, text, text, uuid)', 'execute')
  and not has_function_privilege('anon', 'app.delete_word(uuid)', 'execute')
  and not has_function_privilege('public', 'app.set_list_active(uuid, boolean)', 'execute'),
  'executable by authenticated only');

set local role anon;
select throws_ok($$select app.save_word(null, 'it', 'ciao', 'salut', null)$$, '42501', null, 'anon cannot save a word');
reset role;

select set_config('request.jwt.claims', '{}', true);
set local role authenticated;
select throws_ok($$select app.save_word(null, 'it', 'ciao', 'salut', null)$$, '28000', null, 'a call without a signed-in user is refused');
reset role;

-- Owner ----------------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-0000000000c7", "role": "authenticated"}', true);
set local role authenticated;
select lives_ok($$select app.save_word(null, 'it', '  ciao  ', ' salut ', '  Ciao a tutti  ', 'a1000000-0000-4000-8000-0000000000c7')$$,
  'the owner can save a word');
reset role;
select is((select count(*)::int from app.card where user_id = 'a0000000-0000-4000-8000-0000000000c7' and kind = 'word'
  and front = 'ciao' and back = 'salut' and context = 'Ciao a tutti' and state = 'new' and source = 'manual'
  and language = 'it' and due_at <= now() and list_id = 'a1000000-0000-4000-8000-0000000000c7'), 1,
  'it is stored trimmed, new, manual, due now, in the list');
select isnt((select app_active_since from app.profile where user_id = 'a0000000-0000-4000-8000-0000000000c7'), null, 'the profile is marked active');

set local role authenticated;
select lives_ok($$select app.save_word(null, 'it', 'grazie', 'merci', '')$$, 'the example is optional');
reset role;
select is((select context is null and list_id is null from app.card where front = 'grazie'), true, 'a blank example and no list are stored as null');

set local role authenticated;
select lives_ok($$select app.save_word((select id from app.card where front = 'ciao'), 'es', 'ciao!', 'bonjour', null, null)$$,
  'the owner can edit a word');
reset role;
select is((select front || '|' || back || '|' || language || '|' || coalesce(context, 'null') || '|' || coalesce(list_id::text, 'null')
  from app.card where front = 'ciao!'), 'ciao!|bonjour|it|null|null', 'the edit changes the text and list, never the language');

-- Validation -------------------------------------------------------------------------------------------------------------

set local role authenticated;
select throws_ok($$select app.save_word(null, 'it', '   ', 'x', null)$$, '22023', null, 'a blank term is refused');
select throws_ok($$select app.save_word(null, 'it', repeat('x', 121), 'x', null)$$, '22023', null, 'a term over 120 characters is refused');
select throws_ok($$select app.save_word(null, 'it', 'x', '', null)$$, '22023', null, 'a blank translation is refused');
select throws_ok($$select app.save_word(null, 'it', 'x', repeat('x', 301), null)$$, '22023', null, 'a translation over 300 characters is refused');
select throws_ok($$select app.save_word(null, 'it', 'x', 'y', repeat('x', 501))$$, '22023', null, 'an example over 500 characters is refused');
select throws_ok($$select app.save_word(null, 'zz', 'x', 'y', null)$$, '22023', null, 'an unknown language is refused');
select throws_ok($$select app.save_word(null, 'it', 'x', 'y', null, 'b1000000-0000-4000-8000-0000000000c7')$$, '22023', null, 'the list of another user is refused');
select throws_ok($$select app.save_word(null, 'it', 'x', 'y', null, 'a2000000-0000-4000-8000-0000000000c7')$$, '22023', null, 'a list of another language is refused');
reset role;

-- Another user ------------------------------------------------------------------------------------------------------------

select set_config('t.word', (select id::text from app.card where front = 'ciao!'), true);
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-0000000000c7", "role": "authenticated"}', true);
set local role authenticated;
select throws_ok($$select app.save_word(current_setting('t.word')::uuid, 'it', 'piratage', 'x', null)$$, 'P0002', null, 'another user cannot edit the word');
select throws_ok($$select app.delete_word(current_setting('t.word')::uuid)$$, 'P0002', null, 'another user cannot delete the word');
select throws_ok($$select app.set_list_active('a1000000-0000-4000-8000-0000000000c7', false)$$, 'P0002', null, 'another user cannot pause the list');
reset role;
select is((select front from app.card where front = 'ciao!'), 'ciao!', 'the word is untouched');
select is((select active from app.card_list where id = 'a1000000-0000-4000-8000-0000000000c7'), true, 'the list is untouched');

-- Delete and pause ---------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-0000000000c7", "role": "authenticated"}', true);
set local role authenticated;
select lives_ok($$select app.delete_word((select id from app.card where front = 'grazie'))$$, 'the owner can delete a word');
select throws_ok($$select app.delete_word((select id from app.card where front = 'grazie'))$$, 'P0002', null, 'a deleted word cannot be deleted again');
select lives_ok($$select app.set_list_active('a1000000-0000-4000-8000-0000000000c7', false)$$, 'the owner can pause a list');
reset role;
select isnt((select deleted_at from app.card where front = 'grazie'), null, 'the word is soft-deleted (the row stays)');
select is((select active from app.card_list where id = 'a1000000-0000-4000-8000-0000000000c7'), false, 'the list is paused');
set local role authenticated;
select lives_ok($$select app.set_list_active('a1000000-0000-4000-8000-0000000000c7', true)$$, 'the owner can resume a list');
select throws_ok($$select app.set_list_active(gen_random_uuid(), true)$$, 'P0002', null, 'an unknown list is not found');
reset role;
select is((select active from app.card_list where id = 'a1000000-0000-4000-8000-0000000000c7'), true, 'the list is active again');

select * from finish();
rollback;
