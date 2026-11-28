import { z } from "zod";
import {
  ALPHABET_LETTER_KINDS,
  ALPHABET_LIMITS,
  ALPHABET_PRACTICE_MAX,
  ALPHABET_SCRIPTS,
  alphabetGroupIdSchema,
  alphabetGroupSchema,
  alphabetLetterKindSchema,
  alphabetLetterSchema,
  alphabetScriptSchema,
  alphabetWordSchema,
  type AlphabetGroup,
  type AlphabetLetter,
  type AlphabetLetterKind,
  type AlphabetScript,
  type AlphabetWord,
} from "@dailylingua/schemas";
import { dateKeySchema, languageSchema } from "./common";
import { reviewStateSchema } from "./vocabulary";

/**
 * Alphabets: curated letter data, one file per language in `src/lib/alphabets/` (Russian: `@dailylingua/content`). The letter,
 * group and word schemas are shared with `apps/web` in `@dailylingua/schemas`. A group of
 * letters practised successfully becomes a spaced-repetition card (`alphabet_cards`), scheduled
 * like the grammar cards. The exercises are generated from the letter data, not authored.
 */

export {
  ALPHABET_LETTER_KINDS,
  ALPHABET_LIMITS,
  ALPHABET_PRACTICE_MAX,
  ALPHABET_SCRIPTS,
  alphabetGroupIdSchema,
  alphabetGroupSchema,
  alphabetLetterKindSchema,
  alphabetLetterSchema,
  alphabetScriptSchema,
  alphabetWordSchema,
  type AlphabetGroup,
  type AlphabetLetter,
  type AlphabetLetterKind,
  type AlphabetScript,
  type AlphabetWord,
};

export const alphabetSchema = z.object({
  language: languageSchema,
  script: alphabetScriptSchema,
  /** Date of the last change to the letters (`YYYY-MM-DD`). */
  version: dateKeySchema,
  /** The whole alphabet, in alphabetical order. */
  letters: z.array(alphabetLetterSchema).min(1),
  /** In teaching order. */
  groups: z.array(alphabetGroupSchema).min(1),
  /** Day a native speaker approved the whole alphabet; null = draft, hidden in production. */
  reviewedOn: dateKeySchema.nullable(),
});
export type Alphabet = z.infer<typeof alphabetSchema>;

/** A group of letters practised successfully, kept as a review card. */
export const alphabetCardSchema = z.object({
  id: z.string().min(1),
  groupId: alphabetGroupIdSchema,
  language: languageSchema,
  status: z.enum(["learning", "known"]),
  review: reviewStateSchema,
  addedOn: dateKeySchema,
});
export type AlphabetCard = z.infer<typeof alphabetCardSchema>;

/** Result of one run through the exercises of a group, sent by the client. */
export const recordAlphabetPracticeInputSchema = z
  .object({
    groupId: alphabetGroupIdSchema,
    correct: z.number().int().min(0).max(ALPHABET_PRACTICE_MAX),
    total: z.number().int().min(1).max(ALPHABET_PRACTICE_MAX),
    /** Review count of the card the user saw; null when they had no card. Refused if it changed since. */
    expectedReviewCount: z.number().int().nonnegative().nullable(),
  })
  .refine((i) => i.correct <= i.total, { message: "correct > total", path: ["correct"] });
export type RecordAlphabetPracticeInput = z.infer<typeof recordAlphabetPracticeInputSchema>;

/** Answers to the reading check of a language; `day` is the day the check was drawn (its seed). */
export const recordAlphabetCheckInputSchema = z.object({
  language: languageSchema,
  day: dateKeySchema,
  /** The option picked for each question, null for « Je ne sais pas ». */
  choices: z.array(z.number().int().min(0).max(3).nullable()).min(1).max(40),
});
export type RecordAlphabetCheckInput = z.infer<typeof recordAlphabetCheckInputSchema>;

/** A generated question; `options` are 4 distinct strings and `answer` indexes the right one. */
export type AlphabetExercise =
  | { type: "letter-to-latin"; upper: string; lower: string; display?: string; options: string[]; answer: number }
  | { type: "latin-to-letter"; latin: string; soundFr: string; options: string[]; answer: number }
  | { type: "read-word"; word: string; options: string[]; answer: number }
  | { type: "listen-word"; word: string; options: string[]; answer: number };
