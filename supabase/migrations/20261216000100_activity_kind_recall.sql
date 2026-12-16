-- New mission activity kind: "recall", the typed vocabulary quiz that opens a language session
-- (docs/superpowers/specs/2026-12-16-mission-quatre-competences-design.md, lot 1).
--
-- Additive only: the check constraint gains one value; existing rows are unchanged.

alter table public.mission_activities drop constraint mission_activities_kind_check;

alter table public.mission_activities
  add constraint mission_activities_kind_check
  check (kind in ('reading', 'listening', 'watching', 'comprehension', 'vocabulary', 'writing', 'speaking', 'recall'));
