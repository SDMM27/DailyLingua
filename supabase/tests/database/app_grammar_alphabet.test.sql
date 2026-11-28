-- pgTAP tests for the Grammaire and Alphabet functions (20261128000900): app.finish_grammar_sheet and app.mark_letters_seen.
-- A finished sheet becomes a grammar card due tomorrow, a practised letter a script card due tomorrow; nothing is
-- rewritten twice; another user is untouched; the input is validated.
-- Run with `npm run db:test`. Everything is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-0000000000c9', 'authenticated', 'authenticated', 'g-a@test.invalid'),
  ('00000000-0000-0000-0000-000000000000', 'b0000000-0000-4000-8000-0000000000c9', 'authenticated', 'authenticated', 'g-b@test.invalid');

-- Access --------------------------------------------------------------------------------------------------------

select ok(prosecdef and proconfig = array['search_path=""'], 'finish_grammar_sheet is security definer with an empty search_path')
  from pg_proc where oid = 'app.finish_grammar_sheet(text, text)'::regprocedure;
select ok(prosecdef and proconfig = array['search_path=""'], 'mark_letters_seen is security definer with an empty search_path')
  from pg_proc where oid = 'app.mark_letters_seen(text, text[])'::regprocedure;
select ok(has_function_privilege('authenticated', 'app.finish_grammar_sheet(text, text)', 'execute')
  and has_function_privilege('authenticated', 'app.mark_letters_seen(text, text[])', 'execute')
  and not has_function_privilege('anon', 'app.finish_grammar_sheet(text, text)', 'execute')
  and not has_function_privilege('anon', 'app.mark_letters_seen(text, text[])', 'execute')
  and not has_function_privilege('public', 'app.finish_grammar_sheet(text, text)', 'execute'),
  'executable by authenticated only');

set local role anon;
select throws_ok($$select app.finish_grammar_sheet('ru', 'ru-a1-gender')$$, '42501', null, 'anon cannot finish a sheet');
select throws_ok($$select app.mark_letters_seen('ru', array['я'])$$, '42501', null, 'anon cannot mark letters');
reset role;

select set_config('request.jwt.claims', '{}', true);
set local role authenticated;
select throws_ok($$select app.finish_grammar_sheet('ru', 'ru-a1-gender')$$, '28000', null, 'a sheet call without a signed-in user is refused');
select throws_ok($$select app.mark_letters_seen('ru', array['я'])$$, '28000', null, 'a letters call without a signed-in user is refused');
reset role;

-- Grammar sheet ------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-0000000000c9", "role": "authenticated"}', true);
set local role authenticated;
select is(app.finish_grammar_sheet('ru', 'ru-a1-gender'), true, 'finishing a sheet creates its card');
reset role;
select is((select count(*)::int from app.card where user_id = 'a0000000-0000-4000-8000-0000000000c9' and kind = 'grammar'
  and ref = 'ru-a1-gender' and language = 'ru' and state = 'new' and source = 'manual'
  and due_at > now() + interval '23 hours' and due_at <= now() + interval '1 day'), 1,
  'the card is a new grammar card, due tomorrow');
select isnt((select app_active_since from app.profile where user_id = 'a0000000-0000-4000-8000-0000000000c9'), null, 'the profile is marked active');

update app.card set state = 'review', reps = 3, due_at = '2030-01-01T00:00:00Z' where ref = 'ru-a1-gender';
set local role authenticated;
select is(app.finish_grammar_sheet('ru', 'ru-a1-gender'), false, 'finishing it again creates nothing');
reset role;
select is((select count(*)::int from app.card where user_id = 'a0000000-0000-4000-8000-0000000000c9' and kind = 'grammar'), 1, 'still one card');
select is((select state || reps::text || to_char(due_at, 'YYYY') from app.card where ref = 'ru-a1-gender'), 'review32030',
  'an existing card keeps its review state');

set local role authenticated;
select throws_ok($$select app.finish_grammar_sheet('xx', 'xx-a1-gender')$$, '22023', null, 'an unknown language is refused');
select throws_ok($$select app.finish_grammar_sheet(null, 'ru-a1-gender')$$, '22023', null, 'a null language is refused');
select throws_ok($$select app.finish_grammar_sheet('ru', null)$$, '22023', null, 'a null id is refused');
select throws_ok($$select app.finish_grammar_sheet('ru', 'ru-a1-Gender')$$, '22023', null, 'an id with a capital is refused');
select throws_ok($$select app.finish_grammar_sheet('ru', 'ru-a9-gender')$$, '22023', null, 'an id with an unknown level is refused');
select throws_ok($$select app.finish_grammar_sheet('ru', 'it-a1-articles')$$, '22023', null, 'an id of another language is refused');
select throws_ok($$select app.finish_grammar_sheet('ru', 'ru-a1-' || repeat('x', 80))$$, '22023', null, 'a too long id is refused');
reset role;

-- Letters --------------------------------------------------------------------------------------------------------------

set local role authenticated;
select is(app.mark_letters_seen('ru', array['я', 'ж', 'б']), 3, 'practising 3 new letters creates 3 cards');
reset role;
select is((select count(*)::int from app.card where user_id = 'a0000000-0000-4000-8000-0000000000c9' and kind = 'script'
  and language = 'ru' and front = ref and state = 'new' and source = 'manual'
  and due_at > now() + interval '23 hours' and due_at <= now() + interval '1 day'), 3,
  'they are new script cards, due tomorrow');

set local role authenticated;
select is(app.mark_letters_seen('ru', array['я', 'д']), 1, 'only the letter not seen yet is created');
reset role;
select is((select count(*)::int from app.card where user_id = 'a0000000-0000-4000-8000-0000000000c9' and kind = 'script'), 4, 'four letters in all');

set local role authenticated;
select throws_ok($$select app.mark_letters_seen('xx', array['я'])$$, '22023', null, 'an unknown language is refused for letters');
select throws_ok($$select app.mark_letters_seen('ru', null)$$, '22023', null, 'no letters is refused');
select throws_ok($$select app.mark_letters_seen('ru', array[]::text[])$$, '22023', null, 'an empty list is refused');
select throws_ok($$select app.mark_letters_seen('ru', array['я', 'я'])$$, '22023', null, 'duplicate letters are refused');
select throws_ok($$select app.mark_letters_seen('ru', array[' я'])$$, '22023', null, 'a letter with a space is refused');
select throws_ok($$select app.mark_letters_seen('ru', array['abcde'])$$, '22023', null, 'a too long letter is refused');
select throws_ok($$select app.mark_letters_seen('ru', array[null]::text[])$$, '22023', null, 'a null letter is refused');
reset role;

-- Another user ----------------------------------------------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-0000000000c9", "role": "authenticated"}', true);
set local role authenticated;
select is(app.finish_grammar_sheet('ru', 'ru-a1-gender'), true, 'another user gets their own card for the same sheet');
select is(app.mark_letters_seen('ru', array['я']), 1, 'and their own card for the same letter');
select is((select count(*)::int from app.card where kind in ('grammar', 'script')), 2, 'they only see their own cards');
reset role;
select is((select count(*)::int from app.card where user_id = 'a0000000-0000-4000-8000-0000000000c9'), 5, 'the first user cards are untouched');

select * from finish();
rollback;
