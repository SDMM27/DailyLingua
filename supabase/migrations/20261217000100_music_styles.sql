-- Music styles of the learner (lot 2, « Pour aller plus loin »): one list for every language,
-- written by the music card on the mission screen, not by save_preferences (left untouched).
--
--  * profiles.music_styles text[], empty by default: existing rows get no style.
--  * Only the known styles, each at most once (a check cannot hold a subquery: small immutable function).
--  * The owner may update the column (the "profiles: owner can update" policy already exists).

create function public.is_valid_music_styles(p_styles text[]) returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_styles is not null
    and p_styles <@ array['pop', 'rock', 'rap', 'electro', 'acoustique']::text[]
    and cardinality(p_styles) = (select count(distinct s) from unnest(p_styles) as s);
$$;

alter table public.profiles
  add column music_styles text[] not null default '{}',
  add constraint profiles_music_styles_check check (public.is_valid_music_styles(music_styles));

grant update (music_styles) on public.profiles to authenticated;
