"use server";

import { deleteWord, saveWord, setListActive } from "@dailylingua/data";
import { listStateInputSchema, wordInputSchema } from "@dailylingua/schemas";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { saveErrorKey, type SaveErrorKey } from "@/lib/data-errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** What the word sheet gets back. `attempt` changes at every answer so that the form can reset its fields. */
export type WordFormState = {
  attempt: number;
  error?: SaveErrorKey;
  /** Kept after an error so that the learner does not lose what they typed. */
  term?: string;
  translation?: string;
  example?: string;
  listId?: string;
};

async function signedInClient() {
  const client = await createSupabaseServerClient();
  const { data } = await client.auth.getUser();
  if (!data.user) redirect("/sign-in");
  return client;
}

/** Back to the word list, on the list the learner was looking at (an id of a list, never a free path). */
function wordsPath(list: FormDataEntryValue | null, error?: SaveErrorKey): string {
  const id = z.uuid().safeParse(list);
  const search = new URLSearchParams();
  if (id.success) search.set("list", id.data);
  if (error) search.set("error", error);
  const query = search.toString();
  return query === "" ? "/library/words" : `/library/words?${query}`;
}

/** Creates or edits a word from the sheet, then goes back to the list. */
export async function saveWordAction(previous: WordFormState, formData: FormData): Promise<WordFormState> {
  const attempt = previous.attempt + 1;
  const text = (name: string) => String(formData.get(name) ?? "");
  const kept = { term: text("term"), translation: text("translation"), example: text("example"), listId: text("listId") };
  const parsed = wordInputSchema.safeParse({
    id: text("id") || undefined,
    language: text("language"),
    term: kept.term,
    translation: kept.translation,
    example: kept.example,
    listId: kept.listId || undefined,
  });
  if (!parsed.success) return { attempt, error: "invalid", ...kept };

  const client = await signedInClient();
  try {
    await saveWord(client, parsed.data);
  } catch (error) {
    console.error("saveWord failed", error);
    return { attempt, error: saveErrorKey(error), ...kept };
  }
  revalidatePath("/library/words");
  redirect(wordsPath(formData.get("list")));
}

/** Deletes a word (soft delete), then goes back to the list. */
export async function deleteWordAction(formData: FormData): Promise<void> {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) redirect(wordsPath(formData.get("list")));
  const client = await signedInClient();
  try {
    await deleteWord(client, id.data);
  } catch (error) {
    console.error("deleteWord failed", error);
    redirect(wordsPath(formData.get("list"), saveErrorKey(error)));
  }
  revalidatePath("/library/words");
  redirect(wordsPath(formData.get("list")));
}

/** Pauses or resumes a list: its words leave or join the words to review. A failure goes back to the list with `?error=`. */
export async function setListStateAction(formData: FormData): Promise<void> {
  const parsed = listStateInputSchema.safeParse({ listId: formData.get("listId"), active: formData.get("active") === "true" });
  if (!parsed.success) return;
  const client = await signedInClient();
  try {
    await setListActive(client, parsed.data.listId, parsed.data.active);
  } catch (error) {
    console.error("setListActive failed", error);
    redirect(wordsPath(formData.get("list"), saveErrorKey(error)));
  }
  revalidatePath("/library/words");
}
