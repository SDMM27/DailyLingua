import { z } from "zod";
import { cefrLevelSchema, languageSchema, type CefrLevel } from "./common";

export const CUSTOM_LESSON_LIMITS = { subject: 120, opinion: 4000 } as const;

/** Below B1 a text on a chosen subject is either too hard or too poor: beginners keep their path. */
export const CUSTOM_LESSON_LEVELS: readonly CefrLevel[] = ["B1", "B2", "C1", "C2"];

export const createCustomLessonInputSchema = z.object({
  subject: z
    .string()
    .trim()
    .max(CUSTOM_LESSON_LIMITS.subject)
    // At least two letters or digits: the database counts characters, not UTF-16 units (« 😀 » has two).
    .regex(/[\p{L}\p{N}].*[\p{L}\p{N}]/u),
  language: languageSchema,
});
export type CreateCustomLessonInput = z.infer<typeof createCustomLessonInputSchema>;

export const createCustomLessonResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("started"), id: z.uuid() }),
  /** level: below B1; busy: one is already being written; limit: the month's lessons are used up. */
  z.object({ status: z.enum(["guest", "level", "busy", "limit", "unavailable"]) }),
]);
export type CreateCustomLessonResult = z.infer<typeof createCustomLessonResultSchema>;

const httpsUrl = z.url({ protocol: /^https$/ });

export const lessonImageSchema = z.object({
  url: httpsUrl,
  /** Page of the file, with its full licence. */
  page: httpsUrl,
  credit: z.string(),
  licence: z.string(),
});
export type LessonImage = z.infer<typeof lessonImageSchema>;

export const lessonPodcastSchema = z.object({
  title: z.string(),
  show: z.string(),
  /** The publisher's own file, played from there and never copied. */
  audioUrl: httpsUrl,
  /** Page of the episode in Apple's directory. */
  pageUrl: httpsUrl,
  minutes: z.number().int(),
});
export type LessonPodcast = z.infer<typeof lessonPodcastSchema>;

export const customLessonContentSchema = z.object({
  title: z.string().min(1),
  hook: z.string().min(1),
  /** Only for subjects that invite a judgement. */
  scale: z.object({ question: z.string(), left: z.string(), right: z.string() }).nullable(),
  chapters: z
    .array(
      z.object({
        label: z.string(),
        title: z.string(),
        highlight: z.string(),
        paragraphs: z.array(z.string().min(1)).min(1),
        image: lessonImageSchema.nullable(),
      }),
    )
    .length(3),
  /** Only the id is stored: YouTube's terms limit how long its other data can be kept. */
  videoId: z.string().nullable(),
  watchFor: z.string(),
  /** Missing in the lessons written before podcasts were added. */
  podcast: lessonPodcastSchema.extend({ listenFor: z.string() }).nullable().default(null),
  gap: z.object({ before: z.string(), after: z.string(), answer: z.string(), choices: z.array(z.string()).length(3) }),
  opinion: z.object({ question: z.string(), questionFr: z.string() }),
  takeaways: z.array(z.string()).min(1),
  nextSubjects: z.array(z.string()),
  sources: z.array(z.object({ title: z.string(), url: httpsUrl })).min(1),
  /** Points the check found doubtful and could not correct, in French. */
  doubts: z.array(z.string()),
});
export type CustomLessonContent = z.infer<typeof customLessonContentSchema>;

export const CUSTOM_LESSON_STEPS = ["sources", "writing", "checking", "illustrating"] as const;
export type CustomLessonStep = (typeof CUSTOM_LESSON_STEPS)[number];

const base = z.object({ id: z.uuid(), language: languageSchema, level: cefrLevelSchema, subject: z.string() });

export const lessonFeedbackSchema = z.enum(["more", "not_for_me"]);
export type LessonFeedback = z.infer<typeof lessonFeedbackSchema>;

export const customLessonSchema = z.discriminatedUnion("status", [
  base.extend({ status: z.literal("preparing"), step: z.enum(CUSTOM_LESSON_STEPS) }),
  base.extend({ status: z.literal("failed") }),
  base.extend({
    status: z.literal("ready"),
    content: customLessonContentSchema,
    opinion: z.string(),
    finished: z.boolean(),
    feedback: lessonFeedbackSchema.nullable(),
  }),
]);
export type CustomLesson = z.infer<typeof customLessonSchema>;

export const customLessonSummarySchema = base.extend({
  status: z.enum(["preparing", "ready"]),
  title: z.string().nullable(),
  finished: z.boolean(),
  finishedAt: z.string().nullable().optional(),
});
export type CustomLessonSummary = z.infer<typeof customLessonSummarySchema>;

export const saveLessonOpinionInputSchema = z.object({
  id: z.uuid(),
  opinion: z.string().max(CUSTOM_LESSON_LIMITS.opinion),
  finished: z.boolean(),
});
export type SaveLessonOpinionInput = z.infer<typeof saveLessonOpinionInputSchema>;

export const saveLessonFeedbackInputSchema = z.object({ id: z.uuid(), feedback: lessonFeedbackSchema });
export type SaveLessonFeedbackInput = z.infer<typeof saveLessonFeedbackInputSchema>;
