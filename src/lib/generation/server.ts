import "server-only";
import { after } from "next/server";
import type { DateKey } from "@/lib/schemas/common";
import type { CreateCustomLessonResult } from "@/lib/schemas/custom-lesson";
import type { VocabularyTranslationResult } from "@/lib/schemas/vocabulary";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { gradeAssessment, type GradeAssessmentOutcome } from "@/lib/assessment/grade-assessment";
import { readAssessmentDraftPolicy } from "@/lib/assessment/policy";
import { createSupabaseAssessmentStore } from "@/lib/assessment/supabase-store";
import { createClaudeAssessmentGrader } from "./assessment-grading";
import {
  DEFAULT_MISSION_MODEL,
  readAssessmentGradingConfig,
  readCustomLessonConfig,
  readGuestDailyMissionCap,
  readVocabularyTranslationConfig,
  readWritingFeedbackConfig,
} from "./config";
import { createSupabaseCustomLessonStore, startCustomLesson, type StartCustomLessonRequest } from "./custom-lesson-service";
import { existingArticles } from "@/lib/content/wikipedia";
import type { LessonIdeasResult } from "@/lib/schemas/passion";
import { createFailoverParseClient } from "./anthropic-client";
import { createSupabaseLessonIdeasStore, suggestLessonIdeas, type IdeasParseClient, type LessonIdeasRequest } from "./lesson-ideas";
import { createLessonWriterDeps } from "./write-custom-lesson";
import type { ContentProposal, GenerateMissionOutcome } from "./generate-mission";
import { createContentProposer, createMissionPreparer, createSessionReplacer } from "./preparer";
import type { Language } from "@/lib/schemas/common";
import type { ReplaceSessionOutcome } from "./replace-session";
import {
  createClaudeVocabularyTranslator,
  createSupabaseVocabularyTranslationStore,
  translateVocabulary,
  type TranslateVocabularyRequest,
} from "./vocabulary-translation";
import { createClaudeWordExplainer, lookUpWord, type LookUpWordOutcome, type LookUpWordRequest } from "./word-lookup";
import { createClaudeWritingReviewer } from "./writing-feedback";
import {
  createSupabaseWritingFeedbackStore,
  requestWritingFeedback,
  type RequestWritingFeedbackInput,
  type WritingFeedbackOutcome,
} from "./writing-feedback-service";

/**
 * Writes the mission of `userId` for `date` with the service role. Only call it with the id of
 * the signed-in user (the repository does): the admin client bypasses RLS.
 */
export async function prepareMission(
  userId: string,
  date: DateKey,
  choices?: Partial<Record<Language, string>>,
  studyDates?: readonly DateKey[],
): Promise<GenerateMissionOutcome> {
  return createMissionPreparer(createSupabaseAdminClient(), { log: console.warn })(userId, date, choices, studyDates);
}

/** The contents `userId` can choose from for the mission of `date`. Same rule as `prepareMission`. */
export async function proposeMissionContents(
  userId: string,
  date: DateKey,
  pickedIds?: readonly string[],
  studyDates?: readonly DateKey[],
): Promise<ContentProposal[]> {
  return createContentProposer(createSupabaseAdminClient(), { log: console.warn })(userId, date, pickedIds, studyDates);
}

/**
 * Reserves the mission of guest `userId` for `date` against GUEST_DAILY_MISSION_CAP: false once all
 * guests together reserved that many missions over the last 24 hours. The reservation is kept in a
 * log that deleting or upgrading the account does not touch, and taken atomically, so concurrent
 * requests cannot overshoot. Asking again for the same guest and day returns true without counting.
 */
export async function reserveGuestMission(userId: string, date: DateKey): Promise<boolean> {
  const cap = readGuestDailyMissionCap();
  if (cap === null) return true;
  const { data, error } = await createSupabaseAdminClient().rpc("reserve_guest_mission", {
    p_user_id: userId,
    p_date: date,
    p_cap: cap,
  });
  if (error) throw new Error(`Supabase (missions des invités) : ${error.message}`);
  return data;
}

/**
 * Replaces one session of the mission of `userId` with another readable content. Same rule as
 * `prepareMission`: only with the signed-in user id (the repository first reads the session
 * through RLS, which proves it is theirs).
 */
export async function replaceSession(userId: string, sessionId: string): Promise<ReplaceSessionOutcome> {
  return createSessionReplacer(createSupabaseAdminClient(), { log: console.warn })(userId, sessionId);
}

/**
 * Reviews a written production with the service role, or null when the review is off (no API key,
 * or WRITING_FEEDBACK=off). Same rule as `prepareMission`: only with the signed-in user's id.
 */
export function writingFeedbackReviewer():
  | ((input: RequestWritingFeedbackInput) => Promise<WritingFeedbackOutcome>)
  | null {
  const config = readWritingFeedbackConfig();
  if (!config.enabled) return null;
  return (input) =>
    requestWritingFeedback(input, {
      store: createSupabaseWritingFeedbackStore(createSupabaseAdminClient()),
      reviewer: createClaudeWritingReviewer({ apiKeys: config.apiKeys, model: config.model }),
      log: console.warn,
    });
}

/**
 * Grades a skills assessment with the service role, or null when the grading is off (no API key, or
 * ASSESSMENT_GRADING=off). Same rule as `prepareMission`: only with the signed-in user's id.
 */
export function assessmentGrader(): ((input: { userId: string; assessmentId: string }) => Promise<GradeAssessmentOutcome>) | null {
  const config = readAssessmentGradingConfig();
  if (!config.enabled) return null;
  return (input) =>
    gradeAssessment(input, {
      store: createSupabaseAssessmentStore(createSupabaseAdminClient()),
      grader: createClaudeAssessmentGrader({ apiKeys: config.apiKeys, model: config.model }),
      policy: readAssessmentDraftPolicy(),
      log: console.warn,
    });
}

/**
 * Translates imported words with the service role, or null when the translation is off (no API
 * key, or VOCABULARY_TRANSLATION=off). Same rule as `prepareMission`: only with the signed-in
 * user's id.
 */
export function vocabularyTranslator(): ((input: TranslateVocabularyRequest) => Promise<VocabularyTranslationResult>) | null {
  const config = readVocabularyTranslationConfig();
  if (!config.enabled) return null;
  return (input) =>
    translateVocabulary(input, {
      store: createSupabaseVocabularyTranslationStore(createSupabaseAdminClient()),
      translator: createClaudeVocabularyTranslator({ apiKeys: config.apiKeys, model: config.model }),
      log: console.warn,
    });
}

/** Looks up the words touched in a text; on and off with `vocabularyTranslator`, same rule on the user's id. */
export function wordLookup(): ((input: LookUpWordRequest) => Promise<LookUpWordOutcome>) | null {
  const config = readVocabularyTranslationConfig();
  if (!config.enabled) return null;
  return (input) =>
    lookUpWord(input, {
      store: createSupabaseVocabularyTranslationStore(createSupabaseAdminClient()),
      explain: createClaudeWordExplainer({ apiKeys: config.apiKeys, model: config.model }),
      log: console.warn,
    });
}

/**
 * Starts a lesson on a chosen subject, or null when the feature is off (see `readCustomLessonConfig`). The
 * writing goes on after the response, within the `maxDuration` of the route. Same rule on the user's id.
 */
export function customLessonStarter(): ((input: StartCustomLessonRequest) => Promise<CreateCustomLessonResult>) | null {
  const config = readCustomLessonConfig();
  if (!config.enabled) return null;
  return (input) =>
    startCustomLesson(input, {
      store: createSupabaseCustomLessonStore(createSupabaseAdminClient()),
      writer: createLessonWriterDeps({ ...config, log: console.warn }),
      cap: config.monthlyCap,
      later: after,
      log: console.warn,
    });
}

/** Suggests lessons from the learner's passions; on and off with `customLessonStarter`, same rule on the user's id. */
export function lessonIdeasSuggester(): ((input: LessonIdeasRequest) => Promise<LessonIdeasResult>) | null {
  const config = readCustomLessonConfig();
  if (!config.enabled) return null;
  return (input) =>
    suggestLessonIdeas(input, {
      store: createSupabaseLessonIdeasStore(createSupabaseAdminClient()),
      client: createFailoverParseClient<IdeasParseClient>({ apiKeys: config.apiKeys, timeoutMs: 25_000 }),
      model: DEFAULT_MISSION_MODEL,
      existingArticles,
      log: console.warn,
    });
}
