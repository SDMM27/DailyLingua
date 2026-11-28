-- Reverse of the public -> app migration (cutover rollback, §7 of the migration plan). Run through
-- `npm run migration:rollback`, never by hand on a hosted project.
--
-- Puts back into public what the old app can read of the work done in the new app since :since (a date):
-- the reviews of the cards that came from the old app are replayed with the old Leitner rules on
-- vocabulary_items, grammar_cards, alphabet_cards and correction_cards (box, due day, last review, count),
-- and journalled in vocabulary_reviews for words. Cards created in the new app and productions have no
-- place in public: they are counted, and the productions are exported to a JSON lines file when
-- `-v export=<file>` is given. Every line of the result is `check|ok|detail`. The transaction is rolled
-- back unless psql receives `-v apply=1`.
--
-- Replaying again is harmless: only the reviews of a local day after the card's last_reviewed_on are
-- replayed, so a second run finds nothing new (a review made later on an already replayed day is not).
\set ON_ERROR_STOP on
\set QUIET on
\if :{?apply}
\else
  \set apply 0
\endif
\if :{?since}
\else
  -- psql has no exit code here: the wrapper always passes since.
  \echo 'since is required (-v since=YYYY-MM-DD)'
  \quit
\endif

\if :{?export}
  \set export_note 'exported'
\else
  \set export_note 'not exported (pass -v export=<file>)'
\endif

begin;

create temp table rollback_result (pos serial, check_name text, ok boolean, detail text) on commit drop;
create temp table rollback_snap (phase text, tbl text, n bigint, digest text) on commit drop;
create temp table rollback_params on commit drop as select :'since'::date as since;

create function pg_temp.snap(p_phase text) returns void
language plpgsql as $$
declare
  t record;
  v_n bigint;
  v_digest text;
begin
  for t in
    select table_name from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'
      and table_name not in ('vocabulary_items', 'vocabulary_reviews', 'grammar_cards', 'alphabet_cards', 'correction_cards')
    order by table_name
  loop
    execute format('select count(*), md5(coalesce(string_agg(x::text, %L order by x::text), %L)) from public.%I x',
      chr(10), '', t.table_name) into v_n, v_digest;
    insert into rollback_snap values (p_phase, t.table_name, v_n, v_digest);
  end loop;
end;
$$;

-- Old app rules (src/lib/domain/spaced-repetition.ts): again -> box 0, hard -> same box and half the
-- interval, good -> +1, easy -> +2, intervals 1, 2, 4, 8, 16, 32, 64 days.
create function pg_temp.leitner(p_box int, p_rating int, out box int, out days int)
language plpgsql immutable as $$
declare
  v_intervals int[] := array[1, 2, 4, 8, 16, 32, 64];
begin
  box := case p_rating when 1 then 0 when 2 then p_box when 3 then least(p_box + 1, 6) else least(p_box + 2, 6) end;
  box := least(greatest(box, 0), 6);
  days := case when p_rating = 2 then greatest(1, v_intervals[least(greatest(p_box, 0), 6) + 1] / 2)
               else v_intervals[box + 1] end;
end;
$$;

create function pg_temp.replay() returns void
language plpgsql as $$
declare
  v_since date := (select since from rollback_params);
  c record;
  r record;
  v_box int;
  v_due date;
  v_last date;
  v_count int;
  v_step record;
  v_reviews int := 0;
  v_cards int := 0;
  v_journal int := 0;
  v_replayed int;
begin
  for c in
    select m.legacy_table, m.legacy_id, ac.id as card_id, ac.user_id, coalesce(p.time_zone, 'UTC') as tz
    from app.card ac
    join app.legacy_map m on m.app_table = 'card' and m.app_id = ac.id::text
      and m.legacy_table in ('vocabulary_items', 'grammar_cards', 'alphabet_cards', 'correction_cards')
    left join public.profiles p on p.id = ac.user_id
    where exists (select 1 from app.review_log l where l.card_id = ac.id and l.origin = 'fsrs'
                  and l.reviewed_at >= v_since)
    order by ac.user_id, ac.id
  loop
    v_count := null;
    execute format('select box, due_on, last_reviewed_on, review_count from public.%I where id = $1 for update',
      c.legacy_table) into v_box, v_due, v_last, v_count using c.legacy_id::uuid;
    if v_count is null then  -- EXECUTE does not set FOUND
      continue;  -- the source row was deleted in the old app: nothing to put back
    end if;
    v_replayed := 0;
    for r in
      select l.rating, l.mode, l.reviewed_at, (l.reviewed_at at time zone c.tz)::date as day
      from app.review_log l
      where l.card_id = c.card_id and l.origin = 'fsrs' and l.reviewed_at >= v_since
        and (l.reviewed_at at time zone c.tz)::date > coalesce(v_last, '-infinity'::date)
      order by l.reviewed_at, l.id
    loop
      v_step := pg_temp.leitner(v_box, r.rating);
      if c.legacy_table = 'vocabulary_items' then
        insert into public.vocabulary_reviews
          (user_id, item_id, reviewed_at, reviewed_on, grade, box_before, box_after, due_on_after, mode, days_since_last)
        values
          (c.user_id, c.legacy_id::uuid, r.reviewed_at, r.day,
           case r.rating when 1 then 'again' when 2 then 'hard' when 3 then 'good' else 'easy' end,
           v_box, v_step.box, r.day + v_step.days,
           case when r.mode in ('flip', 'translate', 'produce', 'listen', 'cloze') then r.mode else 'flip' end,
           case when v_last is null then null else least(greatest(r.day - v_last, 0), 32767)::smallint end);
        v_journal := v_journal + 1;
      end if;
      v_box := v_step.box;
      v_due := r.day + v_step.days;
      v_last := r.day;
      v_count := v_count + 1;
      v_reviews := v_reviews + 1;
      v_replayed := v_replayed + 1;
    end loop;
    if v_replayed > 0 then
      execute format('update public.%I set box = $2, due_on = $3, last_reviewed_on = $4, review_count = $5 where id = $1',
        c.legacy_table) using c.legacy_id::uuid, v_box, v_due, v_last, v_count;
      v_cards := v_cards + 1;
    end if;
  end loop;
  insert into rollback_result (check_name, ok, detail) values
    ('reviews replayed', true, v_reviews || ' review(s) on ' || v_cards || ' card(s), ' || v_journal || ' journalled in vocabulary_reviews');
end;
$$;

do $$
begin
  perform pg_temp.snap('before');
  perform pg_temp.replay();
  perform pg_temp.snap('after');
end;
$$;

-- What cannot go back: cards created in the new app (and their reviews), productions written there.
insert into rollback_result (check_name, ok, detail)
select 'new-app cards not put back', true,
       count(distinct ac.id) || ' card(s), ' || count(l.id) || ' review(s)'
from app.card ac
join app.review_log l on l.card_id = ac.id and l.origin = 'fsrs' and l.reviewed_at >= (select since from rollback_params)
where not exists (select 1 from app.legacy_map m where m.app_table = 'card' and m.app_id = ac.id::text);

create temp table rollback_productions on commit drop as
select pr.id, pr.user_id, pr.language, pr.mode, pr.task, pr.text, pr.created_at,
       (select to_jsonb(c) - 'user_id' from app.correction c where c.production_id = pr.id
        order by c.created_at desc limit 1) as correction
from app.production pr
where pr.created_at >= (select since from rollback_params)
  and not exists (select 1 from app.legacy_map m where m.app_table = 'production' and m.app_id = pr.id::text);

insert into rollback_result (check_name, ok, detail)
select 'new-app productions', true,
       count(*) || ' production(s), ' || :'export_note'
from rollback_productions;

-- Only the five card tables may change.
insert into rollback_result (check_name, ok, detail)
select 'rest of public untouched', count(*) = 0,
       coalesce(string_agg(a.tbl, ', '), (select count(*) || ' tables' from rollback_snap where phase = 'before'))
from rollback_snap a join rollback_snap b on b.tbl = a.tbl and b.phase = 'after'
where a.phase = 'before' and (a.n, a.digest) is distinct from (b.n, b.digest);

\pset format unaligned
\pset tuples_only on
\pset fieldsep '|'
\if :{?export}
  \o :export
  select to_jsonb(p) from rollback_productions p order by p.user_id, p.created_at;
  \o
\endif
select check_name, case when ok then 'ok' else 'FAIL' end, detail from rollback_result order by pos;

\if :apply
  -- Never commit a run with a failed check.
  do $$
  begin
    if exists (select 1 from rollback_result where not ok) then
      raise exception 'a check failed: nothing applied';
    end if;
  end;
  $$;
  commit;
\else
  rollback;
\endif
