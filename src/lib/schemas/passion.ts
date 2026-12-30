import { z } from "zod";
import { languageSchema } from "./common";
import { CUSTOM_LESSON_LIMITS } from "./custom-lesson";

export const PASSION_LIMITS = { label: 80, count: 20 } as const;

export const passionLabelSchema = z
  .string()
  .trim()
  .max(PASSION_LIMITS.label, "Au plus 80 caractères.")
  .regex(/[\p{L}\p{N}].*[\p{L}\p{N}]/u, "Écris au moins deux lettres.");

export const passionSchema = z.object({ id: z.uuid(), label: z.string() });
export type Passion = z.infer<typeof passionSchema>;

export const addPassionInputSchema = z.object({ label: passionLabelSchema });
export const updatePassionInputSchema = z.object({ id: z.uuid(), label: passionLabelSchema });
export const removePassionInputSchema = z.object({ id: z.uuid() });

export const lessonIdeaSchema = z.object({
  /** Name of its Wikipedia article, in the studied language: a title made up by the model was not reliable (trial of 2026-12-30). */
  title: z.string().min(1),
  /** In French: what the lesson is asked about. */
  subject: z.string().min(2).max(CUSTOM_LESSON_LIMITS.subject),
  /** The passion it comes from, as the learner wrote it. */
  passion: z.string(),
  /** From a field next to the passion, to open the horizon. */
  surprise: z.boolean(),
});
export type LessonIdea = z.infer<typeof lessonIdeaSchema>;
export const lessonIdeasSchema = z.array(lessonIdeaSchema).min(1);

export const requestLessonIdeasInputSchema = z.object({
  language: languageSchema,
  /** Asks for other ideas; otherwise the saved ones are given when they still match the shelf. */
  more: z.boolean().default(false),
});
export type RequestLessonIdeasInput = z.infer<typeof requestLessonIdeasInputSchema>;

export const lessonIdeasResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("ready"), ideas: lessonIdeasSchema }),
  /** level: below B1; empty: no passion yet; limit: too many requests today or this month. */
  z.object({ status: z.enum(["guest", "level", "empty", "limit", "unavailable"]) }),
]);
export type LessonIdeasResult = z.infer<typeof lessonIdeasResultSchema>;
