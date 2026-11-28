-- Schema `app`: the history screen lists the learner's old-app missions (read-only archive). legacy_record stays
-- closed to clients (review M4 of milestone 1: it holds raw copies of tables the user could not always read);
-- this function exposes only the day and the completion of the caller's own missions. Additive.

create function app.archived_missions()
returns table (legacy_id text, mission_day date, completed boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select r.legacy_id,
         case when r.payload ->> 'mission_date' ~ '^\d{4}-\d{2}-\d{2}' then left(r.payload ->> 'mission_date', 10)::date end,
         r.payload ->> 'completed_at' is not null
  from app.legacy_record r
  where r.user_id = (select auth.uid()) and r.legacy_table = 'missions'
  order by 2 desc nulls last, r.legacy_id;
$$;

revoke execute on function app.archived_missions() from public, anon;
grant execute on function app.archived_missions() to authenticated;
