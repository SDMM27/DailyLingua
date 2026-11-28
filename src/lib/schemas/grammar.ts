import { z } from "zod";
import {
  aiReviewSchema,
  GRAMMAR_GAP,
  GRAMMAR_LIMITS,
  grammarExampleSchema,
  grammarExerciseSchema,
  grammarPointIdSchema,
  grammarPointSchema,
  grammarTableSchema,
  type AiReview,
  type GrammarExample,
  type GrammarExercise,
  type GrammarPoint,
  type GrammarTable,
} from "@dailylingua/schemas";
import { dateKeySchema, languageSchema } from "./common";
import { reviewStateSchema } from "./vocabulary";

/**
 * Grammar points: curated lessons, one course file per language in `src/lib/grammar/courses/` (Russian and Italian:
 * `@dailylingua/content`; authoring rules: `src/lib/grammar/AUTHORING.md`). The point schemas are shared with `apps/web` in
 * `@dailylingua/schemas`. A point practised successfully becomes a spaced-repetition card (`grammar_cards`), scheduled like
 * the correction cards.
 */

export {
  aiReviewSchema,
  GRAMMAR_GAP,
  GRAMMAR_LIMITS,
  grammarExampleSchema,
  grammarExerciseSchema,
  grammarPointIdSchema,
  grammarPointSchema,
  grammarTableSchema,
  type AiReview,
  type GrammarExample,
  type GrammarExercise,
  type GrammarPoint,
  type GrammarTable,
};

export const grammarCourseSchema = z.object({
  language: languageSchema,
  /** Date of the last change to the points (`YYYY-MM-DD`). */
  version: dateKeySchema,
  /** In teaching order. */
  points: z.array(grammarPointSchema),
});
export type GrammarCourse = z.infer<typeof grammarCourseSchema>;

/** A grammar point practised successfully, kept as a review card. */
export const grammarCardSchema = z.object({
  id: z.string().min(1),
  pointId: grammarPointIdSchema,
  language: languageSchema,
  status: z.enum(["learning", "known"]),
  review: reviewStateSchema,
  addedOn: dateKeySchema,
});
export type GrammarCard = z.infer<typeof grammarCardSchema>;

/** Where a point stands for the learner. */
export const GRAMMAR_POINT_STATES = ["new", "practised", "mastered"] as const;
export type GrammarPointState = (typeof GRAMMAR_POINT_STATES)[number];

/** Result of one run through the exercises of a point, sent by the client. */
export const recordGrammarPracticeInputSchema = z
  .object({
    pointId: grammarPointIdSchema,
    correct: z.number().int().min(0).max(GRAMMAR_LIMITS.exercises.max),
    total: z.number().int().min(1).max(GRAMMAR_LIMITS.exercises.max),
    /** Review count of the card the user saw; null when they had no card. Refused if it changed since. */
    expectedReviewCount: z.number().int().nonnegative().nullable(),
  })
  .refine((i) => i.correct <= i.total, { message: "correct > total", path: ["correct"] });
export type RecordGrammarPracticeInput = z.infer<typeof recordGrammarPracticeInputSchema>;

export const grammarCardIdInputSchema = z.object({ id: z.string().min(1) });
