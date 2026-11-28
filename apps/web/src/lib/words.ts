import type { WordRow } from "@dailylingua/data";

function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();
}

/** Words whose term, translation or example contains `query` (ignoring case and accents), in the list `list` ("all" for every word). */
export function filterWords(words: readonly WordRow[], list: string, query: string): WordRow[] {
  const needle = fold(query.trim());
  return words.filter((word) => (list === "all" || word.list_id === list)
    && (needle === "" || [word.front, word.back ?? "", word.context ?? ""].some((text) => fold(text).includes(needle))));
}

/** A URL of the words screen: only the parameters that differ from the defaults. */
export function wordsHref(params: { list?: string; q?: string; edit?: string; term?: string }): string {
  const search = new URLSearchParams();
  if (params.list && params.list !== "all") search.set("list", params.list);
  if (params.q) search.set("q", params.q);
  if (params.edit) search.set("edit", params.edit);
  if (params.term) search.set("term", params.term);
  const query = search.toString();
  return query === "" ? "/library/words" : `/library/words?${query}`;
}
