import { z } from "zod";
import { dateKeySchema, languageSchema } from "./common";

/**
 * Beginner path units, ported from the rewrite (`packages/schemas/src/unit.ts` on `dev`): the situation
 * units and the end-of-path bilan; the writing units (Cyrillic) are left out.
 */
export const UNIT_ID_PATTERN = /^[a-z]{2}-(a0|a1)-\d{2}-[a-z0-9-]{2,40}$/;
export const unitIdSchema = z.string().regex(UNIT_ID_PATTERN, "Expected a unit id like it-a1-01-saluer");

/** Text in the two languages the rewrite explains in; the old app only shows `fr`. */
export const l10nSchema = z.strictObject({ fr: z.string().min(1), en: z.string().min(1) });
export type L10n = z.infer<typeof l10nSchema>;

export const unitSteps = ["dialogue", "key_phrases", "grammar", "exercises", "conversation", "test"] as const;
export const unitStepSchema = z.enum(unitSteps);
export type UnitStep = z.infer<typeof unitStepSchema>;

export const unitLessonIds = ["l1", "l2", "l3"] as const;
export const unitLessonIdSchema = z.enum(unitLessonIds);
export type UnitLessonId = z.infer<typeof unitLessonIdSchema>;

const idSchema = z.string().min(1).max(40);
const audioPathSchema = z.string().min(1).nullable();
const textSchema = z.string().min(1);
const promptSchema = z.union([l10nSchema, textSchema]);
const optionSchema = z.strictObject({ id: idSchema, text: textSchema });

const mcqFields = {
  id: idSchema,
  prompt: promptSchema,
  options: z.array(optionSchema).min(2).max(4),
  answer: idSchema,
  explain: l10nSchema,
};

export const unitItemSchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...mcqFields, kind: z.literal("mcq"), audio: audioPathSchema }),
  z.strictObject({ ...mcqFields, kind: z.literal("listen_mcq"), audio: textSchema, audioText: textSchema }),
  z.strictObject({
    id: idSchema,
    kind: z.literal("order"),
    prompt: l10nSchema,
    tokens: z.array(textSchema).min(2).max(10),
    distractors: z.array(textSchema).max(2),
    answer: textSchema,
    accept: z.array(textSchema),
    explain: l10nSchema,
  }),
  z.strictObject({
    id: idSchema,
    kind: z.literal("cloze"),
    before: z.string(),
    after: z.string(),
    accept: z.array(textSchema).min(1),
    hint: l10nSchema.nullable(),
    explain: l10nSchema,
  }),
  z.strictObject({ id: idSchema, kind: z.literal("type"), prompt: l10nSchema, accept: z.array(textSchema).min(1), explain: l10nSchema }),
  z.strictObject({
    id: idSchema,
    kind: z.literal("match"),
    pairs: z.array(z.strictObject({ left: textSchema, right: l10nSchema })).min(3).max(5),
    explain: l10nSchema,
  }),
]);
export type UnitItem = z.infer<typeof unitItemSchema>;

const speakerSchema = z.strictObject({ id: idSchema, name: textSchema, voice: textSchema });
const transliterationSchema = z.string().min(1).nullable().default(null);

const lineSchema = z.strictObject({
  id: idSchema,
  speaker: idSchema,
  text: textSchema,
  transliteration: transliterationSchema,
  translation: l10nSchema,
  audio: audioPathSchema,
});

const glossSchema = z.strictObject({
  form: textSchema,
  lemma: textSchema,
  meaning: l10nSchema,
  note: l10nSchema.nullable(),
  isNew: z.boolean(),
});

const lessonSchema = z.strictObject({
  id: unitLessonIdSchema,
  steps: z.array(z.strictObject({ step: unitStepSchema, itemIds: z.array(idSchema), threshold: z.number().min(0).max(1) })).min(1),
});

/** Fields every kind of unit has, the bilan included. */
const headerFields = {
  id: unitIdSchema,
  language: languageSchema,
  order: z.number().int().min(1),
  title: l10nSchema,
  situation: l10nSchema,
  minutes: z.number().int().min(1),
  canDo: z.array(z.strictObject({ id: idSchema, text: l10nSchema })).min(2).max(3),
  aiReview: z.strictObject({ reviewedOn: dateKeySchema, passes: z.number().int().min(2), arbiter: textSchema }).nullable(),
  status: z.enum(["draft", "reviewed", "published"]).default("draft"),
};

/** A situation unit: a dialogue, its key phrases, a grammar point, exercises, a conversation and the end test. */
export const situationUnitSchema = z.strictObject({
  ...headerFields,
  items: z.array(unitItemSchema).min(1),
  lessons: z.array(lessonSchema).length(3),
  test: z.strictObject({ itemIds: z.array(idSchema).length(10), passScore: z.literal(8) }),
  kind: z.literal("situation"),
  level: z.enum(["A0", "A1"]),
  grammarPointId: z.string().min(1).nullable(),
  dialogue: z.strictObject({
    title: textSchema,
    speakers: z.array(speakerSchema).length(2),
    lines: z.array(lineSchema).min(6).max(10),
    audio: audioPathSchema,
    glosses: z.array(glossSchema),
  }),
  keyPhrases: z
    .array(z.strictObject({ id: idSchema, text: textSchema, translation: l10nSchema, lineId: idSchema.nullable(), audio: audioPathSchema }))
    .min(6)
    .max(10),
  grammar: z.strictObject({ summary: l10nSchema, itemIds: z.array(idSchema).min(2) }).nullable(),
  conversation: z.strictObject({
    turns: z
      .array(
        z.strictObject({
          id: idSchema,
          speaker: idSchema,
          text: textSchema,
          transliteration: transliterationSchema,
          translation: l10nSchema,
          audio: audioPathSchema,
          itemId: idSchema.nullable(),
        }),
      )
      .min(1),
  }),
});

/**
 * The end-of-path bilan (ported from the rewrite, `j4-pr3.md` §2): only a test of 10 items drawn from the tests of
 * other units of its language. The author writes the draws; the registry resolves them (`AssessmentUnit`).
 */
export const assessmentUnitSourceSchema = z.strictObject({
  ...headerFields,
  kind: z.literal("assessment"),
  level: z.literal("A1"),
  /** The 10 questions, in the order shown (units mixed). */
  draws: z.array(z.strictObject({ unit: unitIdSchema, item: idSchema })).length(10),
});

export const unitSchema = z.discriminatedUnion("kind", [situationUnitSchema, assessmentUnitSourceSchema]);

/** What an author writes (`transliteration` may be left out). */
export type UnitSource = z.input<typeof unitSchema>;
export type SituationUnit = z.output<typeof situationUnitSchema>;
export type UnitLesson = SituationUnit["lessons"][number];

/** A bilan once its draws are resolved: one lesson holding only the test, made of the drawn items. */
export type AssessmentUnit = z.output<typeof assessmentUnitSourceSchema> & {
  /** The drawn items, ids rewritten `<nn>-<itemId>` (`nn` = number of the source unit in its id). */
  items: UnitItem[];
  lessons: UnitLesson[];
  test: SituationUnit["test"];
  /** For each drawn item id, the unit it comes from (the fail screen lists those to review). */
  drawnFrom: Record<string, string>;
};

export type Unit = SituationUnit | AssessmentUnit;
export type Gloss = SituationUnit["dialogue"]["glosses"][number];

export function isAssessmentUnit(unit: Unit): unit is AssessmentUnit {
  return unit.kind === "assessment";
}

/** What the client sends when a step is done: the step and, for the test, the answers (graded again on the server). */
export const recordUnitStepInputSchema = z.strictObject({
  unitId: unitIdSchema,
  lesson: unitLessonIdSchema,
  step: unitStepSchema.exclude(["test"]),
});
export type RecordUnitStepInput = z.infer<typeof recordUnitStepInputSchema>;

export const submitUnitTestInputSchema = z.strictObject({
  unitId: unitIdSchema,
  answers: z.array(z.strictObject({ itemId: idSchema, answer: z.string().max(400) })).max(10),
});
export type SubmitUnitTestInput = z.infer<typeof submitUnitTestInputSchema>;

/** A learner's progress in one unit, as stored in `unit_progress`. */
export interface UnitProgress {
  unitId: string;
  /** Validated steps by key (`"l1:dialogue"`) with the instant of validation. */
  steps: Record<string, string>;
  bestScore: number | null;
  testAttempts: number;
  passedAt: string | null;
}
