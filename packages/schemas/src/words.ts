import { z } from "zod";
import { languageCodeSchema } from "./common";

export const wordLimits = { term: 120, translation: 300, example: 500 } as const;

/** What the vocabulary sheet submits (the database validates the same bounds). */
export const wordInputSchema = z.object({
  /** Absent for a new word. */
  id: z.uuid().optional(),
  language: languageCodeSchema,
  term: z.string().trim().min(1).max(wordLimits.term),
  translation: z.string().trim().min(1).max(wordLimits.translation),
  example: z.string().trim().max(wordLimits.example).default(""),
  /** Absent: the word is in no list. */
  listId: z.uuid().optional(),
});
export type WordInput = z.infer<typeof wordInputSchema>;

export const listStateInputSchema = z.object({
  listId: z.uuid(),
  active: z.boolean(),
});
export type ListStateInput = z.infer<typeof listStateInputSchema>;
