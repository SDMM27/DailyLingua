import { appSchema, type AppClient } from "./client";
import { fetchAll, unwrap } from "./query";

/**
 * The refs of the signed-in user's cards of one kind in a language. A grammar card's ref is the point id (the sheet is
 * « terminée »); a script card's ref is a lower-case letter written by the alphabet practice, or a letter-group id when the
 * card was migrated from the old app.
 */
async function listCardRefs(client: AppClient, language: string, kind: "grammar" | "script"): Promise<string[]> {
  const rows = await fetchAll((from, to) => appSchema(client).from("card")
    .select("ref")
    .eq("language", language).eq("kind", kind).is("deleted_at", null).not("ref", "is", null)
    .order("ref").range(from, to));
  return rows.flatMap(({ ref }) => (ref === null ? [] : [ref]));
}

/** The ids of the grammar points the signed-in user has finished (they have a grammar card for it). */
export function listFinishedGrammarIds(client: AppClient, language: string): Promise<string[]> {
  return listCardRefs(client, language, "grammar");
}

/** The refs of the signed-in user's script cards in a language (see `listCardRefs`). */
export function listScriptRefs(client: AppClient, language: string): Promise<string[]> {
  return listCardRefs(client, language, "script");
}

/** Records a finished sheet (`app.finish_grammar_sheet`): creates the grammar card, due tomorrow, if absent. True when it was created. */
export async function finishGrammarSheet(client: AppClient, language: string, pointId: string): Promise<boolean> {
  return unwrap(await appSchema(client).rpc("finish_grammar_sheet", { p_language: language, p_ref: pointId })) === true;
}

/** Records the letters practised (`app.mark_letters_seen`), lower case; returns how many were new. */
export async function markLettersSeen(client: AppClient, language: string, letters: readonly string[]): Promise<number> {
  return Number(unwrap(await appSchema(client).rpc("mark_letters_seen", { p_language: language, p_letters: [...letters] })) ?? 0);
}
