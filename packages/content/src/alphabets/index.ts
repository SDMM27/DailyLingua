import type { Alphabet } from "@dailylingua/schemas";
import type { DraftPolicy } from "../grammar";
import { ruAlphabet } from "./ru";

export { ruAlphabet };

/** Alphabets offered in `apps/web` (the others stay in the legacy app until they are moved). */
const ALPHABETS: Readonly<Record<string, Alphabet>> = { ru: ruAlphabet };

/** The alphabet of a language, whatever its review state, or undefined (the language has no script to learn). */
export function alphabetOf(language: string): Alphabet | undefined {
  return ALPHABETS[language];
}

/**
 * The alphabet of a language if the learner may see it: under "hide", only one a native speaker (`reviewedOn`) or the
 * reviewer agents (`aiReview`) approved.
 */
export function visibleAlphabet(language: string, policy: DraftPolicy): Alphabet | undefined {
  const alphabet = ALPHABETS[language];
  return alphabet && (policy === "show" || alphabet.reviewedOn !== null || alphabet.aiReview !== undefined) ? alphabet : undefined;
}
