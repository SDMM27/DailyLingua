import type { DraftPolicy } from "@dailylingua/content";

/**
 * Reads a "show" / "hide" variable that decides whether curated content not approved yet is shown. Defaults to "hide" in production (`VERCEL_ENV`),
 * "show" elsewhere. A wrong value fails loudly rather than silently showing drafts.
 */
export function readDraftPolicy(variable: string, source: Record<string, string | undefined> = process.env): DraftPolicy {
  const raw = source[variable]?.trim();
  if (!raw) return source.VERCEL_ENV === "production" ? "hide" : "show";
  if (raw === "show" || raw === "hide") return raw;
  throw new Error(`${variable} invalide : « ${raw} » (valeurs : show, hide).`);
}

/** GRAMMAR_DRAFTS: the grammar points no one has reviewed (neither a native speaker nor an AI pass). */
export const grammarDraftPolicy = () => readDraftPolicy("GRAMMAR_DRAFTS");

/** ALPHABET_DRAFTS: the alphabets no native speaker has approved yet. */
export const alphabetDraftPolicy = () => readDraftPolicy("ALPHABET_DRAFTS");
