import type { WordInput } from "@dailylingua/schemas";
import { appSchema, type AppClient } from "./client";
import { fetchAll, unwrap, unwrapRows } from "./query";

export const wordStates = ["new", "learning", "review", "relearning", "suspended", "known"] as const;
export type WordState = (typeof wordStates)[number];

export interface WordRow {
  id: string;
  front: string;
  back: string | null;
  context: string | null;
  list_id: string | null;
  state: WordState;
  due_at: string;
}

export interface WordList {
  id: string;
  name: string;
  active: boolean;
}

/** The words of the signed-in user in one language (deleted ones excluded), newest first. */
export async function listWords(client: AppClient, language: string): Promise<WordRow[]> {
  const rows = await fetchAll((from, to) => appSchema(client).from("card")
    .select("id, front, back, context, list_id, state, due_at")
    .eq("language", language).eq("kind", "word").is("deleted_at", null)
    .order("created_at", { ascending: false }).order("id").range(from, to));
  return rows.map((row) => ({ ...row, state: row.state as WordState }));
}

export async function listWordLists(client: AppClient, language: string): Promise<WordList[]> {
  return unwrapRows(await appSchema(client).from("card_list").select("id, name, active")
    .eq("language", language).order("name").order("id"));
}

/** Words to review now, as the daily session counts them: already learned once (not `new`), due, not suspended or known, not in a paused list. */
export function countDueWords(words: readonly WordRow[], lists: readonly WordList[], now: Date): number {
  const paused = new Set(lists.filter((list) => !list.active).map((list) => list.id));
  return words.filter((word) => word.state !== "new" && word.state !== "suspended" && word.state !== "known"
    && new Date(word.due_at) <= now && !(word.list_id && paused.has(word.list_id))).length;
}

/** Creates a word (no `id`) or edits one of the signed-in user's words (`app.save_word`); returns its id. */
export async function saveWord(client: AppClient, input: WordInput): Promise<string> {
  const id = unwrap(await appSchema(client).rpc("save_word", {
    p_id: input.id ?? null,
    p_language: input.language,
    p_term: input.term,
    p_translation: input.translation,
    p_example: input.example === "" ? null : input.example,
    p_list_id: input.listId ?? null,
  }));
  return id as string;
}

/** Soft-deletes one of the signed-in user's words (`app.delete_word`). */
export async function deleteWord(client: AppClient, id: string): Promise<void> {
  unwrap(await appSchema(client).rpc("delete_word", { p_id: id }));
}

/** Pauses or resumes one of the signed-in user's lists (`app.set_list_active`). */
export async function setListActive(client: AppClient, listId: string, active: boolean): Promise<void> {
  unwrap(await appSchema(client).rpc("set_list_active", { p_list_id: listId, p_active: active }));
}
