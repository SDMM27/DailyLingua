/** Query parameter of the contents the learner picked in the reading list; repeated, one per language. */
const PICK_PARAM = "contenu";
/** More than the languages worked on a day; the rest of a hand-made address is ignored. */
const MAX_PICKS = 10;

/** The picks of an address, oldest first, without duplicates. */
export function readPicks(value: string | string[] | undefined): string[] {
  const values = (Array.isArray(value) ? value : value ? [value] : []).filter((id) => id.length > 0 && id.length <= 64);
  return [...new Set(values)].slice(-MAX_PICKS);
}

/** Adds the picks to a query string. */
export function appendPicks(params: URLSearchParams, picks: readonly string[]): URLSearchParams {
  for (const id of picks) params.append(PICK_PARAM, id);
  return params;
}

/** The mission page with these contents picked: the newest pick last, as it wins in its language. */
export function missionPickHref(picks: readonly string[], id: string): string {
  return `/mission?${appendPicks(new URLSearchParams(), [...picks.filter((p) => p !== id), id])}`;
}
