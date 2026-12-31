import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { z } from "zod";
import { availableLanguages } from "@/lib/content/availability";
import { SOURCE_CATALOG } from "@/lib/content/catalog";
import { LANGUAGE_CODES } from "@/lib/domain/languages";
import { readContentLicensePolicy } from "@/lib/content/policy";
import {
  assessmentGrader,
  customLessonStarter,
  lessonIdeasSuggester,
  prepareMission,
  proposeMissionContents,
  replaceSession,
  reserveGuestMission,
  vocabularyTranslator,
  wordLookup,
  writingFeedbackReviewer,
} from "@/lib/generation/server";
import { addDays, toDateKey } from "@/lib/domain/dates";
import { weekStart } from "@/lib/domain/week-plan";
import type { ProgressFacts } from "@/lib/domain/progress";
import type { GuestTrialStatus } from "@/lib/domain/guest-trial";
import type { PushSubscriptionInput, ReminderHours, ReminderSettings } from "@/lib/schemas/push";
import { dateKeySchema, type CefrLevel, type ContentType, type DateKey, type Language } from "@/lib/schemas/common";
import type { MissionRequest } from "@/lib/schemas/mission-request";
import type { SetWeekTopicInput, WeekTopic } from "@/lib/schemas/week-topic";
import type { Assessment, AssessmentAnswers, AssessmentGradingResult } from "@/lib/schemas/assessment";
import {
  contentListItemSchema,
  paidSourceSchema,
  sourceInfoSchema,
  type ContentListItem,
  type PaidSource,
  type SourceInfo,
} from "@/lib/schemas/content";
import {
  EMPTY_MISSION_PROGRESS,
  missionHistoryEntrySchema,
  missionSchema,
  type Mission,
  type MissionHistoryEntry,
  type MissionProgress,
} from "@/lib/schemas/mission";
import type { FeedbackInput } from "@/lib/schemas/feedback";
import { correctionCardSchema, type CorrectionCard, type ReviewCorrectionInput } from "@/lib/schemas/correction-card";
import type { AlphabetCheckResult, AlphabetPracticeResult } from "@/lib/domain/alphabet";
import type { GrammarPracticeResult } from "@/lib/domain/grammar";
import {
  alphabetCardSchema,
  type AlphabetCard,
  type RecordAlphabetCheckInput,
  type RecordAlphabetPracticeInput,
} from "@/lib/schemas/alphabet";
import { grammarCardSchema, type GrammarCard, type RecordGrammarPracticeInput } from "@/lib/schemas/grammar";
import { productionEntrySchema, type ProductionEntry } from "@/lib/schemas/production";
import { placementSummarySchema, type PlacementRecord, type PlacementSummary } from "@/lib/schemas/placement";
import { preferencesSchema, type Preferences, type Topic } from "@/lib/schemas/preferences";
import type { MusicStyle } from "@/lib/schemas/music";
import {
  vocabularyItemSchema,
  vocabularyListSchema,
  type ImportVocabularyInput,
  type ImportVocabularyResult,
  type NewVocabularyInput,
  type NewVocabularyListInput,
  type RetentionStats,
  type ReviewInput,
  type LookUpWordInput,
  type TranslateVocabularyInput,
  type UpdateVocabularyListInput,
  type VocabularyItem,
  type VocabularyList,
  type VocabularyTranslationResult,
  type WordLookupResult,
} from "@/lib/schemas/vocabulary";
import type {
  CreateCustomLessonInput,
  CreateCustomLessonResult,
  CustomLesson,
  CustomLessonSummary,
  SaveLessonFeedbackInput,
  SaveLessonOpinionInput,
} from "@/lib/schemas/custom-lesson";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { RecordUnitStepInput, SubmitUnitTestInput, UnitProgress } from "@/lib/schemas/unit";
import type { UnitTestGrade } from "@/lib/domain/units";
import { UserFacingError } from "./errors";
import { buildMockContents, buildMockSources } from "./mock/contents";
import { buildMockProgressFacts } from "./mock/progress";
import { buildMockHistory, buildMockStudyDates } from "./mock/history";
import { buildMockMission } from "./mock/mission";
import { MOCK_PREFERENCES } from "./mock/preferences";
import { buildMockCustomLesson } from "./mock/custom-lesson";
import type { LessonIdea, LessonIdeasResult, Passion, RequestLessonIdeasInput } from "@/lib/schemas/passion";
import { MOCK_PASSIONS, buildMockLessonIdeas } from "./mock/passions";
import { buildMockAlphabetCards } from "./mock/alphabet";
import { buildMockGrammarCards } from "./mock/grammar";
import { buildMockCorrectionCards, buildMockProductions } from "./mock/productions";
import { buildMockVocabulary, buildMockVocabularyLists } from "./mock/vocabulary";
import { createSupabaseRepository } from "./supabase-repository";
import type { WritingFeedbackResult } from "@/lib/schemas/writing-feedback";
import type { ContentProposal } from "@/lib/generation/generate-mission";

/** Outcome of asking for today's mission; internal reasons never leave the server. */
export interface PrepareMissionResult {
  /** pending: another request is writing it, ask again shortly; signup-required: the guest trial is over; rest-day: none of the languages is worked today; choice-unavailable: a content the user picked can no longer be used. */
  status: "ready" | "pending" | "failed" | "no-content" | "signup-required" | "rest-day" | "choice-unavailable";
}

/** Outcome of replacing the content of a session the user cannot read. */
export interface ReplaceContentResult {
  /** no-content: nothing else readable for that language today; limit: too many replacements today. */
  status: "ready" | "no-content" | "limit";
}

/**
 * Single entry point for app data. Pages and server actions depend on this interface only,
 * so the demo implementation and the Supabase one are interchangeable.
 *
 * Every calendar day is computed in the user's time zone (`getToday`) and passed explicitly
 * to the database, which has no date defaults: the server's own date (UTC) is never used.
 */
export interface DailyLinguaRepository {
  /** Demo data: nothing can be saved. */
  readonly isDemo: boolean;
  /** Signed in without an account (anonymous user, free trial). Always false in the demo. */
  readonly isGuest: boolean;
  /** Where the guest stands in the trial; null for a real account and in the demo. */
  getGuestTrial(): Promise<GuestTrialStatus | null>;
  /** E-mail of the signed-in account, null in the demo. */
  getAccountEmail(): Promise<string | null>;
  /** Today's date in the user's time zone. */
  getToday(): Promise<DateKey>;

  /** Null until the user has chosen their languages (first run: see `requirePreferences`). */
  getPreferences(): Promise<Preferences | null>;
  savePreferences(preferences: Preferences): Promise<void>;
  /** The music styles of the « Pour aller plus loin » card (one list for every language). */
  saveMusicStyles(styles: MusicStyle[]): Promise<void>;
  /** Consent to send the voice for transcription (recorded speaking); false withdraws it. */
  setSpeechConsent(consent: boolean): Promise<void>;
  /** The reminders: their local hours and the devices that receive them. Null in the demo. */
  getReminder(): Promise<ReminderSettings | null>;
  setReminderHours(hours: ReminderHours): Promise<void>;
  /** Adds this device to the reminders (it changes owner if another account used it). */
  savePushSubscription(subscription: PushSubscriptionInput): Promise<void>;
  deletePushSubscription(endpoint: string): Promise<void>;
  /**
   * Reserves one transcription of the day atomically (failed ones count too); null when the
   * learner already used `limit` on `usedOn`. Returns the log entry to complete.
   */
  claimTranscription(entry: { sessionId: string; usedOn: DateKey; limit: number }): Promise<string | null>;
  /** The spoken-production facts of one of the user's sessions, or null when it is not theirs. */
  getSpeechSession(
    sessionId: string,
  ): Promise<{ language: Language; mode: "writing" | "spoken" | "speaking"; missionDate: DateKey; level: CefrLevel } | null>;
  /** Records the length of a claimed transcription (its length only: no audio, no text). */
  finishTranscription(id: string, seconds: number): Promise<void>;

  getMission(date: DateKey): Promise<Mission | null>;
  /** The domains the user asked for their missions from today on (« Demain, plutôt »), one per language and day. */
  listMissionRequests(): Promise<MissionRequest[]>;
  /**
   * Asks for a domain for the mission of `date` in a language (`topic` null: no preference again).
   * The date must be from tomorrow to 7 days ahead, and its mission not written yet (UserFacingError otherwise).
   */
  setMissionRequest(input: { language: Language; date: DateKey; topic: Topic | null }): Promise<void>;
  /** The subjects chosen for last week and this one, at most one per language and week. */
  listWeekTopics(): Promise<WeekTopic[]>;
  /** Chooses the subject of this week in a language (`topic` null: « Surprends-moi »); it can change any day. */
  setWeekTopic(input: SetWeekTopicInput): Promise<void>;
  /**
   * Starts the skills assessment of a language with a dossier, or returns the one already in progress
   * (whatever its dossier). Id of the assessment. Refused for a guest (UserFacingError).
   */
  startAssessment(language: Language, dossierId: string): Promise<string>;
  /** The assessment in progress for a language, or null. */
  getCurrentAssessment(language: Language): Promise<Assessment | null>;
  /** The user's assessments, newest first, of one language or of all of them. */
  listAssessments(language?: Language): Promise<Assessment[]>;
  /** Saves the answers so far; the listening plays never go down. Only for an assessment in progress. */
  saveAssessmentAnswers(assessmentId: string, answers: AssessmentAnswers, listeningPlays: number): Promise<void>;
  /**
   * Grades the assessment in progress: one model call, then the levels are decided in code. The
   * answers graded are stored with the result. A failed or slow grading comes back as `unavailable`
   * (the attempt counts); an assessment already graded returns its results.
   */
  gradeAssessment(assessmentId: string): Promise<AssessmentGradingResult>;
  /**
   * Sets the level of the assessment's language to `level` and raises the target level to it when it
   * was lower. The caller computes `level` from the stored results (`receptionLevel`); the database
   * checks it against them. Only for a graded assessment of the user.
   */
  applyAssessmentLevel(assessmentId: string, level: CefrLevel): Promise<void>;
  /**
   * Contents per domain for a language at the given levels: published in the last 14 days, link not
   * broken, active source allowed by the licence policy, classified. Counted over the newest 500.
   */
  listTopicAvailability(language: Language, levels: CefrLevel[]): Promise<Partial<Record<Topic, number>>>;
  /**
   * Writes today's mission if it does not exist yet (idempotent; today is the user's, computed
   * server side). Can take several seconds: it calls the language model.
   */
  prepareTodayMission(choices?: Partial<Record<Language, string>>): Promise<PrepareMissionResult>;
  /**
   * The contents the user can choose from for today's mission, per language (best first). Empty
   * when there is nothing to choose: the mission is then prepared without asking. `pickedIds`: contents
   * picked in the reading list, put first in their language when they can be used.
   */
  listContentChoices(pickedIds?: readonly string[]): Promise<ContentProposal[]>;
  /**
   * « Je n’ai pas accès »: remembers that the user cannot read the content of this session (it is
   * never proposed to them again, even when nothing can replace it) and swaps it for another
   * readable content. The progress of that session is erased. Can take several seconds.
   */
  replaceInaccessibleContent(sessionId: string): Promise<ReplaceContentResult>;
  getMissionProgress(mission: Mission): Promise<MissionProgress>;
  setActivityDone(activityId: string, done: boolean): Promise<void>;
  answerQuestion(sessionId: string, questionId: string, selectedIndex: number): Promise<void>;
  /** Saves the text written for the production task of a session (empty text removes it). */
  saveProduction(sessionId: string, body: string): Promise<void>;
  /** Whether written productions can be reviewed by the language model here. */
  readonly canReviewWriting: boolean;
  /**
   * Saves the text, ticks the writing step, then asks the language model for a review. A failed
   * or slow review comes back as `unavailable`: the step stays done.
   */
  requestWritingFeedback(sessionId: string, body: string, options?: { fromSpeech?: boolean }): Promise<WritingFeedbackResult>;
  /** Adds an expression of the mission to the vocabulary. Idempotent. */
  saveExpression(sessionId: string, expressionId: string): Promise<void>;

  getHistory(): Promise<MissionHistoryEntry[]>;
  getStudyDates(): Promise<DateKey[]>;
  /** The days studied since Monday, per language: where each one stands in its week. */
  getWeekDates(): Promise<Partial<Record<Language, DateKey[]>>>;
  /**
   * The raw facts behind the Progress page: activities completed, vocabulary reviews, words saved and
   * written productions, each with its language and instant. Nothing is stored for the page; it is
   * computed from these (`languageProgress`).
   */
  getProgressData(): Promise<ProgressFacts>;
  /**
   * Written productions of past missions (today included), newest first, at most 300: those with
   * a saved text or a review. `body` is the reviewed text when there is a review, the draft otherwise.
   */
  listProductions(): Promise<ProductionEntry[]>;

  listCorrectionCards(): Promise<CorrectionCard[]>;
  /**
   * Keeps one correction of a session's review as a review card. Idempotent; refused when the
   * correction does not exist.
   */
  addCorrectionCard(sessionId: string, correctionIndex: number): Promise<void>;
  /** Grades a review; returns the card with its new review state. */
  reviewCorrectionCard(input: ReviewCorrectionInput): Promise<CorrectionCard>;
  deleteCorrectionCard(id: string): Promise<void>;

  /** Progress in the units of the beginner path, one entry per unit started. */
  listUnitProgress(): Promise<UnitProgress[]>;
  /** Records a validated step of a unit (idempotent: the first validation instant is kept). */
  recordUnitStep(input: RecordUnitStepInput): Promise<UnitProgress>;
  /**
   * Grades the test of a unit on the server and records the attempt; a pass adds the unit's new words to
   * « Mes mots » (in a list named after the unit), skipping those the learner already has.
   */
  submitUnitTest(input: SubmitUnitTestInput): Promise<UnitTestOutcome>;

  /** Grammar points practised successfully, as review cards (due date order). */
  listGrammarCards(): Promise<GrammarCard[]>;
  /**
   * Records one run through the exercises of a point: creates the card (score of 60 % or more),
   * reviews it when it is due, otherwise records nothing. Refused when the point does not exist
   * or is hidden, or when the card changed since the page was loaded (`expectedReviewCount`).
   */
  recordGrammarPractice(input: RecordGrammarPracticeInput): Promise<GrammarPracticeResult>;
  deleteGrammarCard(id: string): Promise<void>;

  /** Groups of letters practised successfully, as review cards (due date order). */
  listAlphabetCards(): Promise<AlphabetCard[]>;
  /**
   * Records one run through the exercises of a group of letters: creates the card (score of 60 %
   * or more), reviews it when it is due, otherwise records nothing. Refused when the group does
   * not exist or is hidden, or when the card changed since the page was loaded
   * (`expectedReviewCount`).
   */
  recordAlphabetPractice(input: RecordAlphabetPracticeInput): Promise<AlphabetPracticeResult>;
  /**
   * Grades the reading check of an alphabet (rebuilt from `input.day`, today or yesterday). A pass
   * marks every group without a card as known; cards that exist are left untouched.
   */
  recordAlphabetCheck(input: RecordAlphabetCheckInput): Promise<AlphabetCheckResult>;

  listVocabulary(): Promise<VocabularyItem[]>;
  addVocabulary(input: NewVocabularyInput): Promise<VocabularyItem>;
  /** Grades a review; returns the word with its new review state. */
  reviewVocabulary(input: ReviewInput): Promise<VocabularyItem>;
  /** Recall rate per review mode, from the reviews of the last 90 days made 7+ days after the previous one. */
  vocabularyRetention(): Promise<RetentionStats>;
  setVocabularyStatus(id: string, status: VocabularyItem["status"]): Promise<void>;
  deleteVocabulary(id: string): Promise<void>;

  listVocabularyLists(): Promise<VocabularyList[]>;
  /** Refuses a name the user already uses (UserFacingError). */
  createVocabularyList(input: NewVocabularyListInput): Promise<VocabularyList>;
  /** Renames, describes, pauses or reactivates a list; returns it as saved. */
  updateVocabularyList(input: UpdateVocabularyListInput): Promise<VocabularyList>;
  /** Deletes the list and its words. */
  deleteVocabularyList(id: string): Promise<void>;
  /**
   * Adds many words at once, to an existing list, to a new one (`newListName`, created only when at
   * least one word is added) or to none. Words the user already has in that language (case and
   * spacing ignored) are skipped, not overwritten, and returned in `skipped`.
   */
  importVocabulary(input: ImportVocabularyInput): Promise<ImportVocabularyResult>;
  /** Whether imported words can be translated by the language model here. */
  readonly canTranslateVocabulary: boolean;
  /**
   * Suggests French translations; nothing is saved. `guest`: guests cannot use it; `limit`: the
   * day's quota is used up; `unavailable`: off, or the model failed.
   */
  suggestTranslations(input: TranslateVocabularyInput): Promise<VocabularyTranslationResult>;
  /** Dictionary form and meaning of a word touched in a text; nothing is saved. Same outcomes and quota as above. */
  lookUpWord(input: LookUpWordInput): Promise<WordLookupResult>;

  /** Whether lessons on a chosen subject exist here (« Leçon sur mesure »). */
  readonly canCreateLessons: boolean;
  /** Reserves a lesson and has it written after the response: `getCustomLesson` then follows it. */
  createCustomLesson(input: CreateCustomLessonInput): Promise<CreateCustomLessonResult>;
  /** The learner's lessons, newest first (at most 30), without the failed ones. */
  listCustomLessons(): Promise<CustomLessonSummary[]>;
  getCustomLesson(id: string): Promise<CustomLesson | null>;
  /** Saves the opinion written at the end of a lesson; `finished` marks the lesson as done, for good. */
  saveLessonOpinion(input: SaveLessonOpinionInput): Promise<void>;

  /** « Encore comme ça » or « Pas pour moi »: guides the next ideas. */
  saveLessonFeedback(input: SaveLessonFeedbackInput): Promise<void>;

  /** What the learner loves, in their own words, oldest first. */
  listPassions(): Promise<Passion[]>;
  addPassion(label: string): Promise<Passion>;
  updatePassion(passion: Passion): Promise<void>;
  removePassion(id: string): Promise<void>;
  /** The saved ideas for a language, or null when there are none or the passions changed since. */
  getLessonIdeas(language: Language): Promise<LessonIdea[] | null>;
  /** The saved ideas when they still match, otherwise (or with `more`) new ones, which are saved. */
  requestLessonIdeas(input: RequestLessonIdeasInput): Promise<LessonIdeasResult>;

  /** Latest placement test (completed or skipped) of each of the user's languages that has one. */
  listPlacementTests(): Promise<PlacementSummary[]>;
  /**
   * Stores a test. A completed one also sets the current level of its language to the chosen
   * level, atomically.
   */
  recordPlacementTest(record: PlacementRecord): Promise<void>;

  /** Sends a feedback to the editor (write-only: the user cannot read it back). */
  sendFeedback(input: FeedbackInput): Promise<void>;

  /**
   * Latest authentic contents of `languages` (at most `perLanguage` each, newest first), from the
   * active sources allowed by the licence policy. Broken links are left out. `types` keeps only
   * those content types (all of them when absent); `topics` keeps contents sharing at least one of
   * those domains; `levels` keeps those CEFR levels.
   */
  listContents(
    languages: Language[],
    perLanguage: number,
    options?: { types?: ContentType[]; topics?: Topic[]; levels?: CefrLevel[] },
  ): Promise<ContentListItem[]>;
  /** Sources of the catalogue allowed by the licence policy, with their licence. */
  listSources(): Promise<SourceInfo[]>;
  /** Languages that can be chosen: at least one source allowed by the licence policy. */
  listAvailableLanguages(): Promise<Language[]>;
  /**
   * Paid (metered / paywalled) active sources in the user's languages, with whether the user
   * declared they can read each. Language registry order, then name.
   */
  listPaidSources(): Promise<PaidSource[]>;
  /**
   * Declares (or withdraws) the user's access to a paid source; their missions may then use its
   * contents. Idempotent. Refuses a source that is not an active paid one. Nothing about the
   * subscription itself is stored.
   */
  setSourceAccess(sourceId: string, hasAccess: boolean): Promise<void>;
}

export type UnitTestOutcome = Extract<UnitTestGrade, { valid: true }> & { progress: UnitProgress; wordsAdded: number };

export function createMockRepository(): DailyLinguaRepository {
  const today = () => toDateKey(new Date(), MOCK_PREFERENCES.timeZone);
  const readOnly = async (): Promise<never> => {
    throw new UserFacingError("Mode démonstration : rien n’est enregistré.");
  };
  return {
    isDemo: true,
    isGuest: false,
    async getGuestTrial() {
      return null;
    },
    async getAccountEmail() {
      return null;
    },
    async getToday() {
      return today();
    },
    async getPreferences() {
      return preferencesSchema.parse(MOCK_PREFERENCES);
    },
    savePreferences: readOnly,
    saveMusicStyles: readOnly,
    setSpeechConsent: readOnly,
    async getReminder() {
      return null;
    },
    setReminderHours: readOnly,
    savePushSubscription: readOnly,
    deletePushSubscription: readOnly,
    claimTranscription: readOnly,
    finishTranscription: readOnly,
    async getSpeechSession() {
      return null;
    },
    async getMission(date) {
      // The demo only has a mission for the current day.
      return date === today() ? missionSchema.parse(buildMockMission(date)) : null;
    },
    async listMissionRequests() {
      return [];
    },
    setMissionRequest: readOnly,
    async listWeekTopics() {
      return [];
    },
    setWeekTopic: readOnly,
    startAssessment: readOnly,
    async getCurrentAssessment() {
      return null;
    },
    async listAssessments() {
      return [];
    },
    saveAssessmentAnswers: readOnly,
    gradeAssessment: readOnly,
    applyAssessmentLevel: readOnly,
    async listTopicAvailability(language, levels) {
      const counts: Partial<Record<Topic, number>> = {};
      for (const c of buildMockContents(new Date())) {
        if (c.language !== language || !levels.includes(c.difficulty)) continue;
        for (const topic of c.topics) counts[topic] = (counts[topic] ?? 0) + 1;
      }
      return counts;
    },
    async getMissionProgress() {
      return EMPTY_MISSION_PROGRESS;
    },
    async prepareTodayMission() {
      return { status: "ready" }; // the demo always has its mission
    },
    async listContentChoices() {
      return [];
    },
    replaceInaccessibleContent: readOnly,
    setActivityDone: readOnly,
    answerQuestion: readOnly,
    saveProduction: readOnly,
    canReviewWriting: false,
    requestWritingFeedback: readOnly,
    saveExpression: readOnly,
    async getHistory() {
      return z.array(missionHistoryEntrySchema).parse(buildMockHistory(today()));
    },
    async getStudyDates() {
      return z.array(dateKeySchema).parse(buildMockStudyDates(today()));
    },
    async getWeekDates() {
      const dates = buildMockStudyDates(today()).filter((date) => date >= weekStart(today()));
      return Object.fromEntries(MOCK_PREFERENCES.goals.map((goal) => [goal.language, dates]));
    },
    async getProgressData() {
      return buildMockProgressFacts(today(), MOCK_PREFERENCES.timeZone);
    },
    async listProductions() {
      return z.array(productionEntrySchema).parse(buildMockProductions(today()));
    },
    async listCorrectionCards() {
      return z.array(correctionCardSchema).parse(buildMockCorrectionCards(today()));
    },
    addCorrectionCard: readOnly,
    reviewCorrectionCard: readOnly,
    deleteCorrectionCard: readOnly,
    async listGrammarCards() {
      return z.array(grammarCardSchema).parse(buildMockGrammarCards(today()));
    },
    recordGrammarPractice: readOnly,
    async listUnitProgress() {
      return [];
    },
    recordUnitStep: readOnly,
    submitUnitTest: readOnly,
    deleteGrammarCard: readOnly,
    async listAlphabetCards() {
      return z.array(alphabetCardSchema).parse(buildMockAlphabetCards(today()));
    },
    recordAlphabetPractice: readOnly,
    recordAlphabetCheck: readOnly,
    async listVocabulary() {
      return z.array(vocabularyItemSchema).parse(buildMockVocabulary(today()));
    },
    addVocabulary: readOnly,
    reviewVocabulary: readOnly,
    async vocabularyRetention() {
      // A plausible sample, to show the card in the demo.
      return {
        total: { reviews: 71, recalled: 56 },
        byMode: {
          flip: { reviews: 22, recalled: 20 },
          translate: { reviews: 34, recalled: 28 },
          produce: { reviews: 3, recalled: 2 },
          listen: { reviews: 4, recalled: 3 },
          cloze: { reviews: 8, recalled: 3 },
        },
      };
    },
    setVocabularyStatus: readOnly,
    deleteVocabulary: readOnly,
    async listVocabularyLists() {
      return z.array(vocabularyListSchema).parse(buildMockVocabularyLists());
    },
    createVocabularyList: readOnly,
    updateVocabularyList: readOnly,
    deleteVocabularyList: readOnly,
    importVocabulary: readOnly,
    canTranslateVocabulary: false,
    async suggestTranslations() {
      return { status: "unavailable" };
    },
    canCreateLessons: true,
    createCustomLesson: readOnly,
    async listCustomLessons() {
      const { id, language, level, subject, content } = buildMockCustomLesson();
      return [{ id, language, level, subject, status: "ready", title: content.title, finished: false }];
    },
    async getCustomLesson(id) {
      const lesson = buildMockCustomLesson();
      return lesson.id === id ? lesson : null;
    },
    saveLessonOpinion: readOnly,
    saveLessonFeedback: readOnly,
    async listPassions() {
      return MOCK_PASSIONS;
    },
    addPassion: readOnly,
    updatePassion: readOnly,
    removePassion: readOnly,
    async getLessonIdeas() {
      return buildMockLessonIdeas();
    },
    requestLessonIdeas: readOnly,
    async lookUpWord() {
      return { status: "unavailable" };
    },
    async listPlacementTests() {
      // One completed test, to show the screen as it looks once a level was assessed.
      const language = MOCK_PREFERENCES.goals[0];
      return z.array(placementSummarySchema).parse([
        {
          status: "completed",
          language: language.language,
          estimatedLevel: language.level,
          confidence: "medium",
          chosenLevel: language.level,
          takenAt: new Date(`${addDays(today(), -12)}T09:00:00Z`).toISOString(),
        },
      ]);
    },
    recordPlacementTest: readOnly,
    sendFeedback: readOnly,
    async listContents(languages, perLanguage, options) {
      const types = options?.types;
      const topics = options?.topics?.length ? options.topics : undefined;
      const levels = options?.levels?.length ? options.levels : undefined;
      const items = buildMockContents(new Date()).filter(
        (c) =>
          languages.includes(c.language) &&
          (!types || types.includes(c.type)) &&
          (!topics || c.topics.some((t) => topics.includes(t))) &&
          (!levels || levels.includes(c.difficulty)),
      );
      const kept = languages.flatMap((l) => items.filter((c) => c.language === l).slice(0, perLanguage));
      return z.array(contentListItemSchema).parse(kept);
    },
    async listSources() {
      return z.array(sourceInfoSchema).parse(buildMockSources());
    },
    async listAvailableLanguages() {
      return availableLanguages(SOURCE_CATALOG, readContentLicensePolicy());
    },
    async listPaidSources() {
      const policy = readContentLicensePolicy();
      const languages = MOCK_PREFERENCES.goals.map((g) => g.language);
      const paid = SOURCE_CATALOG.filter(
        (s) =>
          s.access !== undefined &&
          s.access !== "free" &&
          languages.includes(s.language) &&
          (policy === "all" || s.license.commercialUse),
      ).map((s) => ({ id: s.key, name: s.name, homepage: s.homepageUrl, language: s.language, access: s.access, declared: false }));
      paid.sort((a, b) => LANGUAGE_CODES.indexOf(a.language) - LANGUAGE_CODES.indexOf(b.language) || a.name.localeCompare(b.name));
      return z.array(paidSourceSchema).parse(paid);
    },
    setSourceAccess: readOnly,
  };
}

/**
 * The repository for the current request.
 *  - Supabase not configured: demo data (what runs on Vercel until the hosted project exists).
 *  - Supabase configured and signed in: the user's data.
 *  - Supabase configured and signed out: redirect to the sign-in screen. There is no demo
 *    for visitors of a real deployment: the proxy already redirects, this is the second line.
 * Memoised per request.
 */
export const getRepository = cache(async (): Promise<DailyLinguaRepository> => {
  if (!getSupabaseEnv()) return createMockRepository();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return createMockRepository();
  // getUser() validates the token with Supabase Auth; it resolves to null without a session.
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/connexion");
  return createSupabaseRepository(supabase, data.user.id, {
    isGuest: data.user.is_anonymous === true,
    reserveGuestMission,
    prepareMission,
    proposeContents: proposeMissionContents,
    replaceSession,
    reviewWriting: writingFeedbackReviewer(),
    gradeAssessment: assessmentGrader(),
    translateVocabulary: vocabularyTranslator(),
    lookUpWord: wordLookup(),
    startCustomLesson: customLessonStarter(),
    suggestLessonIdeas: lessonIdeasSuggester(),
  });
});

/** The preferences, or a redirect to the first-run screen while the user has no language yet. */
export async function requirePreferences(): Promise<Preferences> {
  const preferences = await (await getRepository()).getPreferences();
  if (!preferences) redirect("/bienvenue");
  return preferences;
}

/** Today's date key in the user's time zone. Call after `connection()` so it isn't prerendered. */
export async function getToday(): Promise<DateKey> {
  return (await getRepository()).getToday();
}
