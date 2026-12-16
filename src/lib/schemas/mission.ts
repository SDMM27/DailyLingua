import { z } from "zod";
import { cefrLevelSchema, contentTypeSchema, dateKeySchema, languageSchema } from "./common";
import { INSTRUCTION_LANGUAGES, MAX_CONTENT_TOPICS, SOURCE_AUDIENCES } from "./content";
import { topicSchema } from "./preferences";
import { WRITING_FEEDBACK_LIMITS, writingFeedbackSchema, writingReviewStateSchema } from "./writing-feedback";

export const contentSourceSchema = z.object({
  /** Read from the catalogue on the server (explained in French or English, made for children). */
  traits: z
    .object({
      instructionLanguage: z.enum(INSTRUCTION_LANGUAGES).optional(),
      audience: z.enum(SOURCE_AUDIENCES).optional(),
    })
    .optional(),
  name: z.string().min(1),
  homepage: z.url(),
});

export const contentSchema = z.object({
  title: z.string().min(1),
  type: contentTypeSchema,
  language: languageSchema,
  source: contentSourceSchema,
  url: z.url(),
  difficulty: cefrLevelSchema,
  durationMinutes: z.number().int().positive(),
  summary: z.string().min(1),
  /** Domains of the content (0 to 3 of `TOPICS`); empty while it has not been classified. */
  topics: z.array(topicSchema).max(MAX_CONTENT_TOPICS).default([]),
  /** Podcasts: the episode's audio file (https), played in the app on demand. */
  audioUrl: z.url({ protocol: /^https$/ }).nullish(),
  /**
   * Whether a transcript or full text was actually available to build the exercises.
   * When false, exercises are based only on public metadata (title, description).
   */
  transcriptAvailable: z.boolean(),
});
export type Content = z.infer<typeof contentSchema>;

export const ACTIVITY_KINDS = [
  "reading",
  "listening",
  "watching",
  "comprehension",
  "vocabulary",
  "writing",
  "speaking",
  "recall",
] as const;
export const activityKindSchema = z.enum(ACTIVITY_KINDS);
export type ActivityKind = z.infer<typeof activityKindSchema>;

export const activitySchema = z.object({
  id: z.string().min(1),
  kind: activityKindSchema,
  title: z.string().min(1),
  estimatedMinutes: z.number().int().positive(),
});
export type Activity = z.infer<typeof activitySchema>;

export const comprehensionQuestionSchema = z
  .object({
    id: z.string().min(1),
    prompt: z.string().min(1),
    options: z.array(z.string().min(1)).min(2).max(5),
    answerIndex: z.number().int().nonnegative(),
    explanation: z.string().min(1),
  })
  .refine((q) => q.answerIndex < q.options.length, {
    message: "answerIndex must point to an existing option",
    path: ["answerIndex"],
  });
export type ComprehensionQuestion = z.infer<typeof comprehensionQuestionSchema>;

export const expressionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  translation: z.string().min(1),
  example: z.string().min(1),
  note: z.string().optional(),
});
export type Expression = z.infer<typeof expressionSchema>;

export const productionTaskSchema = z.object({
  mode: z.enum(["writing", "spoken", "speaking"]),
  prompt: z.string().min(1),
  hints: z.array(z.string().min(1)),
  targetLength: z.string().optional(),
});
export type ProductionTask = z.infer<typeof productionTaskSchema>;

export const languageSessionSchema = z.object({
  /** Identifies the session when saving progress (quiz answers, saved expressions). */
  id: z.string().min(1),
  language: languageSchema,
  content: contentSchema,
  activities: z.array(activitySchema).min(1),
  questions: z.array(comprehensionQuestionSchema),
  expressions: z.array(expressionSchema),
  production: productionTaskSchema,
});
export type LanguageSession = z.infer<typeof languageSessionSchema>;

export const EXERCISE_SOURCES = ["ai", "template"] as const;
/** "ai": written by the language model. "template": the deterministic fallback (no model). */
export const exerciseSourceSchema = z.enum(EXERCISE_SOURCES);
export type ExerciseSource = z.infer<typeof exerciseSourceSchema>;

export const missionSchema = z.object({
  id: z.string().min(1),
  date: dateKeySchema,
  budgetMinutes: z.number().int().positive(),
  sessions: z.array(languageSessionSchema).min(1),
  /** How the exercises were written; absent for hand-made missions (demo, seed). */
  exerciseSource: exerciseSourceSchema.optional(),
});
export type Mission = z.infer<typeof missionSchema>;

export const missionHistoryEntrySchema = z.object({
  id: z.string().min(1),
  date: dateKeySchema,
  budgetMinutes: z.number().int().positive(),
  completedMinutes: z.number().int().nonnegative(),
  sessions: z.array(
    z.object({
      language: languageSchema,
      title: z.string().min(1),
      sourceName: z.string().min(1),
      url: z.url(),
      type: contentTypeSchema,
      /** What the user wrote for the written production, if anything. */
      writing: z.string().optional(),
      /** Review of that text by the language model, if one was made (absent on older entries). */
      feedback: writingFeedbackSchema.optional(),
      /** Correct answers / total questions, null if the quiz was skipped. */
      score: z
        .object({ correct: z.number().int().nonnegative(), total: z.number().int().positive() })
        .nullable(),
    }),
  ),
});
export type MissionHistoryEntry = z.infer<typeof missionHistoryEntrySchema>;

/** What the user already did on a mission: ticked activities, quiz answers, saved expressions. */
export const missionProgressSchema = z.object({
  completedActivityIds: z.array(z.string()),
  /** Chosen option index, by session id then question id. */
  answers: z.record(z.string(), z.record(z.string(), z.number().int().nonnegative())),
  savedExpressionIds: z.array(z.string()),
  /** Text written for the production task, by session id. */
  drafts: z.record(z.string(), z.string()),
  /** Reviews of the written production, by session id (only sessions with an attempt). */
  writingReviews: z.record(z.string(), writingReviewStateSchema),
});
export type MissionProgress = z.infer<typeof missionProgressSchema>;

export const EMPTY_MISSION_PROGRESS: MissionProgress = {
  completedActivityIds: [],
  answers: {},
  savedExpressionIds: [],
  drafts: {},
  writingReviews: {},
};

/** Inputs of the mission server actions (validated again on the server). */
export const setActivityDoneInputSchema = z.object({ activityId: z.string().min(1), done: z.boolean() });
export const answerQuestionInputSchema = z.object({
  sessionId: z.string().min(1),
  questionId: z.string().min(1),
  selectedIndex: z.number().int().nonnegative(),
});
/** Input limit of the textarea: what can be sent for review (the database allows more). */
export const MAX_PRODUCTION_LENGTH = WRITING_FEEDBACK_LIMITS.maxChars;
export const saveProductionInputSchema = z.object({
  sessionId: z.string().min(1),
  body: z.string().max(MAX_PRODUCTION_LENGTH, `Le texte est trop long (${MAX_PRODUCTION_LENGTH} caractères maximum).`),
});
export const saveExpressionInputSchema = z.object({
  sessionId: z.string().min(1),
  expressionId: z.string().min(1),
});

/** « Je n’ai pas accès »: the content of this session cannot be read, replace it. */
export const reportNoAccessInputSchema = z.object({ sessionId: z.string().min(1) });
