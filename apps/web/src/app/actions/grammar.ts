"use server";

import { findVisibleGrammarPoint, visibleAlphabet } from "@dailylingua/content";
import { finishGrammarSheet, listEnrollments, markLettersSeen } from "@dailylingua/data";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { alphabetDraftPolicy, grammarDraftPolicy } from "@/lib/content-drafts";
import { PRACTICE_SIZE } from "@/lib/alphabet/letters";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** What the grammar and alphabet screens get back: the learner is never told more than "it worked" or "it did not". */
export type FinishResult = { ok: true; created: boolean } | { ok: false };
export type LettersResult = { ok: true; created: number } | { ok: false };

/** The signed-in client and the language the learner studies (their first enrollment, as on the other screens), or null. */
async function learner() {
  const client = await createSupabaseServerClient();
  const { data } = await client.auth.getUser();
  if (!data.user) return null;
  const language = (await listEnrollments(client))[0]?.language;
  return language ? { client, language } : null;
}

const sheetSchema = z.object({ pointId: z.string().max(80) });

/**
 * The learner finished the exercises of a sheet: the sheet becomes a grammar card due tomorrow, so it enters their
 * reviews. The point must be one of the course the learner may see; the database only checks the shape of the id.
 */
export async function finishSheetAction(input: { pointId: string }): Promise<FinishResult> {
  const parsed = sheetSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  try {
    const who = await learner();
    if (!who || !findVisibleGrammarPoint(who.language, parsed.data.pointId, grammarDraftPolicy())) return { ok: false };
    const created = await finishGrammarSheet(who.client, who.language, parsed.data.pointId);
    revalidatePath("/grammar");
    return { ok: true, created };
  } catch (error) {
    console.error("finishGrammarSheet failed", error);
    return { ok: false };
  }
}

const lettersSchema = z.object({ letters: z.array(z.string().min(1).max(4)).min(1).max(PRACTICE_SIZE) });

/** The learner finished a practice: its letters (lower case, of the alphabet of their language) are marked as seen. */
export async function markLettersSeenAction(input: { letters: string[] }): Promise<LettersResult> {
  const parsed = lettersSchema.safeParse(input);
  if (!parsed.success || new Set(parsed.data.letters).size !== parsed.data.letters.length) return { ok: false };
  try {
    const who = await learner();
    const alphabet = who ? visibleAlphabet(who.language, alphabetDraftPolicy()) : undefined;
    if (!who || !alphabet) return { ok: false };
    const known = new Set(alphabet.letters.map((letter) => letter.lower));
    if (!parsed.data.letters.every((letter) => known.has(letter))) return { ok: false };
    const created = await markLettersSeen(who.client, who.language, parsed.data.letters);
    revalidatePath("/alphabet");
    return { ok: true, created };
  } catch (error) {
    console.error("markLettersSeen failed", error);
    return { ok: false };
  }
}
