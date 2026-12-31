import { addDays } from "@/lib/domain/dates";
import { coverageTarget, frequentWords, lexicalCoverage, type FrequencyRanks } from "@/lib/domain/frequency";
import { loadFrequencyRanks } from "@/lib/frequency";
import { checkStress } from "@/lib/stress";
import { wantedLevels } from "@/lib/domain/levels";
import { goalsForDate } from "@/lib/domain/schedule";
import { isUnwantedPolitics, topicOfTheWeek } from "@/lib/domain/topic-mix";
import { ACT_TYPES, weekStep, type WeekAct } from "@/lib/domain/week-plan";
import { splitBudget, totalMinutes } from "@/lib/domain/time-budget";
import type { CefrLevel, ContentType, DateKey, Language } from "@/lib/schemas/common";
import {
  GENERATION_LIMITS,
  generationMetaSchema,
  generationRequestSchema,
  plannedActivitySchema,
  type CandidateContent,
  type ExerciseGenerator,
  type GenerationMeta,
  type GenerationRequest,
  type GenerationResult,
  type PlannedActivity,
  type GeneratedProductionMode,
} from "@/lib/schemas/generation";
import type {
  ComprehensionQuestion,
  ExerciseSource,
  Expression,
  ProductionTask,
} from "@/lib/schemas/mission";
import type { Preferences, Topic } from "@/lib/schemas/preferences";
import type { UnitProgress } from "@/lib/schemas/unit";
import { onPath } from "@/lib/units/path";
import { GenerationError } from "./errors";
import { chooseProductionMode, planActivities, productionActivityKind, productionTargetLength } from "./plan-activities";
import { diversePicks, rankCandidates, leadFirst, type ContentOption } from "./select-contents";
import { createTemplateGenerator } from "./template-generator";
import { validateGeneratedMission, type ValidatedSession } from "./validate";

/** Contents already used in the last N days are not proposed again. */
const REUSE_WINDOW_DAYS = 30;
const CANDIDATE_POOL = 30;
/** Newest contents read for each of the learner's domains, besides the newest of all. */
const TOPIC_POOL = 10;
const MAX_REASON_LENGTH = 300;
/** At A1–A2 the prompt lists the words of each teaser among this many most frequent forms, and at most this many. */
const FREQUENT_WORDS_TOP = 2000;
const MAX_FREQUENT_WORDS = 10;

/** Storage used by the orchestrator; implemented on Supabase by the app, in memory by the tests. */
export interface MissionStore {
  getPreferences(userId: string): Promise<Preferences | null>;
  /** Progress in the beginner path units: a language on the path gets its unit instead of a content. Absent: no path. */
  listUnitProgress?(userId: string): Promise<UnitProgress[]>;
  /** Recent usable contents of a language (licence policy, active sources, not broken), newest first. `contentTypes` undefined = any type; `declaredSourceIds` = the paid sources the user declared they can read (free sources are always readable). `topics` undefined = any domain; otherwise only the contents sharing at least one of them. `ids` undefined = any content; otherwise only these ones. `levels` undefined = any level. */
  listCandidates(
    language: Language,
    options: { contentTypes?: ContentType[]; topics?: Topic[]; ids?: readonly string[]; levels?: CefrLevel[]; declaredSourceIds: readonly string[]; limit: number },
  ): Promise<CandidateContent[]>;
  /** The domain the user asked for the mission of `date`, per language (« Demain, plutôt : sport »). */
  listMissionRequests(userId: string, date: DateKey): Promise<Partial<Record<Language, Topic>>>;
  /** Paid sources this user declared they have access to (`user_source_access`). */
  listDeclaredSourceIds(userId: string): Promise<string[]>;
  /** Contents already used in this user's missions since `since` (inclusive). */
  listUsedContentIds(userId: string, since: DateKey): Promise<string[]>;
  /** Contents this user declared unreadable (« Je n’ai pas accès »): never proposed to them again. */
  listRefusedContentIds(userId: string): Promise<string[]>;
  claim(
    userId: string,
    date: DateKey,
    budgetMinutes: number,
  ): Promise<{ missionId: string; status: "generating" | "ready" | "failed"; claimed: boolean }>;
  complete(missionId: string, sessions: PlannedSession[], meta: GenerationMeta): Promise<void>;
  fail(missionId: string, error: string): Promise<void>;
  /** Words of `language` due on `date` (being learned, not in a paused list): sizes the quiz. Absent: no quiz. */
  countDueWords?(userId: string, language: Language, date: DateKey): Promise<number>;
}

/** Due words per language of the day, 0 when the store cannot count them. */
export async function countDueWords(
  store: Pick<MissionStore, "countDueWords">,
  userId: string,
  languages: readonly Language[],
  date: DateKey,
): Promise<Map<Language, number>> {
  const counts = await Promise.all(languages.map((language) => store.countDueWords?.(userId, language, date) ?? 0));
  return new Map(languages.map((language, i) => [language, counts[i]]));
}

export interface PlannedSession {
  language: Language;
  contentId: string;
  questions: ComprehensionQuestion[];
  expressions: Expression[];
  production: ProductionTask;
  activities: PlannedActivity[];
}

export type GenerateMissionOutcome =
  | { status: "ready"; missionId: string; source: ExerciseSource | null /* null when it was already ready */ }
  | { status: "pending"; missionId: string } // another request is generating it
  | { status: "failed"; missionId: string | null; reason: string }
  | { status: "no-preferences" }
  | { status: "no-content" }
  /** None of the learner's languages is worked on that weekday: no mission, no row, no model call. */
  | { status: "rest-day" };

/** `reason` of a failed outcome: a content picked by the learner can no longer be used. */
export const CHOICE_UNAVAILABLE = "choice-unavailable";

/** The days studied this week, per language: each language moves along its own week. */
export type StudyDates = Partial<Record<Language, readonly DateKey[]>>;

/** Unknown dates stay unknown; a language missing from known ones was not studied. */
const studiedOn = (dates: StudyDates | undefined, language: Language) => dates && (dates[language] ?? []);

export interface GenerateMissionInput {
  userId: string;
  date: DateKey;
  store: MissionStore;
  generator: ExerciseGenerator;
  /** Used when the generator fails or returns something unusable. Default: the template. */
  fallback?: ExerciseGenerator;
  now?: () => Date;
  log?: (message: string) => void;
  /** Word-frequency ranks of a language. Default: the lists of src/lib/frequency. */
  loadFrequency?: FrequencyLoader;
  /**
   * Content the learner picked per language, among the proposals or in the reading list. When one is no
   * longer usable the mission fails with `CHOICE_UNAVAILABLE`: another content is never used in silence.
   */
  choices?: Partial<Record<Language, string>>;
  /** Days the learner studied: they tell the act of the day. Unknown: the calendar does. */
  studyDates?: StudyDates;
}

export type FrequencyLoader = (language: Language) => Promise<FrequencyRanks>;

/**
 * Ranks of each language, or none for a language whose list cannot be read: the vocabulary of the
 * contents is a refinement of the ranking and must never keep a mission from being written.
 */
export async function loadFrequencies(
  languages: Iterable<Language>,
  { load = loadFrequencyRanks, log = () => {} }: { load?: FrequencyLoader; log?: (message: string) => void } = {},
): Promise<Map<Language, FrequencyRanks>> {
  const ranks = new Map<Language, FrequencyRanks>();
  for (const language of new Set(languages)) {
    try {
      ranks.set(language, await load(language));
    } catch (error) {
      log(`generation: no frequency list for ${language}: ${describeError(error).message}`);
    }
  }
  return ranks;
}

interface PoolOptions {
  /** Day of the mission: decides which of the learner's domains is put forward. */
  date: DateKey;
  goal: Preferences["goals"][number];
  preferences: Preferences;
  declaredSourceIds: readonly string[];
  minutes: number;
  excludeIds: ReadonlySet<string>;
  now: Date;
  /** Word-frequency ranks of the goal's language: the vocabulary of the contents counts at A1–A2. */
  frequency?: FrequencyRanks;
  /** Domain the learner asked for this language and day: tried first, any content when none is usable. */
  topic?: Topic;
}

/** The options of `rankCandidates` for one goal. */
function rankOptions(o: PoolOptions) {
  return {
    level: o.goal.level,
    difficulty: o.preferences.difficulty,
    contentTypes: o.goal.contentTypes,
    minutes: o.minutes,
    excludeIds: o.excludeIds,
    now: o.now,
    frequency: o.frequency ? { language: o.goal.language, ranks: o.frequency } : undefined,
    interests: o.topic ? [o.topic, ...o.goal.topics] : o.goal.topics,
    featuredTopic: o.topic ?? topicOfTheWeek(o.goal.topics, o.date),
  };
}

/**
 * The requests of the day, or none when they cannot be read: the domain is a preference and must
 * never keep a mission from being written.
 */
export async function loadMissionRequests(
  store: Pick<MissionStore, "listMissionRequests">,
  userId: string,
  date: DateKey,
  log: (message: string) => void = () => {},
): Promise<Partial<Record<Language, Topic>>> {
  try {
    return await store.listMissionRequests(userId, date);
  } catch (error) {
    log(`generation: no mission requests for ${date}: ${describeError(error).message}`);
    return {};
  }
}

/** Whether a content is of the day's domain, at a level the learner can use, and not already used or refused. */
function isFeatured(candidate: CandidateContent, o: PoolOptions): boolean {
  const { featuredTopic, interests } = rankOptions(o);
  return (
    featuredTopic !== undefined &&
    candidate.topics.includes(featuredTopic) &&
    wantedLevels(o.goal.level, o.preferences.difficulty).includes(candidate.difficulty) &&
    !isUnwantedPolitics(candidate.topics, interests) &&
    !o.excludeIds.has(candidate.id)
  );
}

/**
 * Contents of the day's domain, read when the newest ones hold none that suits the learner: at their
 * levels, preferred types first, then any type.
 */
async function loadFeatured(store: Pick<MissionStore, "listCandidates">, o: PoolOptions): Promise<CandidateContent[]> {
  const { featuredTopic } = rankOptions(o);
  if (!featuredTopic) return [];
  const levels = wantedLevels(o.goal.level, o.preferences.difficulty);
  const query = { topics: [featuredTopic], levels, declaredSourceIds: o.declaredSourceIds, limit: CANDIDATE_POOL };
  for (const contentTypes of [o.goal.contentTypes, undefined]) {
    const found = (await store.listCandidates(o.goal.language, { ...query, contentTypes })).filter((c) => isFeatured(c, o));
    if (found.length > 0) return found;
  }
  return [];
}

/**
 * Contents that can lead the act at the learner's levels, read on their own: the newest contents of a language
 * are mostly articles and may hold none. Those of the week's domain and of the learner's domains are read apart,
 * so that an older one that suits is found. An extra: when they cannot be read, the proposals go without them.
 */
async function loadLeads(
  store: Pick<MissionStore, "listCandidates">,
  o: PoolOptions,
  act: WeekAct,
  log: (message: string) => void,
): Promise<CandidateContent[]> {
  const levels = wantedLevels(o.goal.level, o.preferences.difficulty);
  const { featuredTopic, interests } = rankOptions(o);
  // Each group on its own: podcasts published daily must not hide the videos.
  const groups = [ACT_TYPES[act], ...(ACT_TYPES[act].includes("video") ? [] : [["video"] as const])]
    .map((types) => types.filter((t) => o.goal.contentTypes.includes(t)))
    .filter((types) => types.length > 0);
  const scopes = [undefined, ...(interests.length > 0 ? [interests] : []), ...(featuredTopic ? [[featuredTopic]] : [])];
  try {
    const found = await Promise.all(
      groups.flatMap((contentTypes) =>
        scopes.map((topics) =>
          store.listCandidates(o.goal.language, { contentTypes, levels, ...(topics && { topics }), declaredSourceIds: o.declaredSourceIds, limit: CANDIDATE_POOL }),
        ),
      ),
    );
    return found.flat();
  } catch (error) {
    log(`generation: no content for ${act} in ${o.goal.language}: ${describeError(error).message}`);
    return [];
  }
}

/** Candidates of a goal's language, or null when none is usable. */
export async function loadUsablePool(store: Pick<MissionStore, "listCandidates">, o: PoolOptions): Promise<CandidateContent[] | null> {
  const usable = (pool: CandidateContent[]) =>
    rankCandidates(pool, rankOptions(o)).length > 0;
  if (o.topic) {
    // The requested domain, at a level the learner can use (the one aimed at and its neighbours), so
    // that the fallback note « pas de contenu à ton niveau » is true. Preferred types first, then any.
    const levels = wantedLevels(o.goal.level, o.preferences.difficulty);
    const inTopic = (pool: CandidateContent[]) => pool.some((c) => !o.excludeIds.has(c.id) && levels.includes(c.difficulty));
    const base = { topics: [o.topic], declaredSourceIds: o.declaredSourceIds, limit: CANDIDATE_POOL };
    let topical = await store.listCandidates(o.goal.language, { ...base, contentTypes: o.goal.contentTypes });
    if (!inTopic(topical)) topical = await store.listCandidates(o.goal.language, base);
    if (inTopic(topical)) return topical;
  }
  // Preferred content types first; any type when none is left (all used, or none published). The newest
  // contents are mostly daily news, so each of the learner's domains is also read on its own: a sport or
  // cinema content is a candidate even when thirty news items came after it.
  const preferred = { contentTypes: o.goal.contentTypes, declaredSourceIds: o.declaredSourceIds };
  const lists = await Promise.all([
    store.listCandidates(o.goal.language, { ...preferred, limit: CANDIDATE_POOL }),
    ...o.goal.topics.map((topic) => store.listCandidates(o.goal.language, { ...preferred, topics: [topic], limit: TOPIC_POOL })),
  ]);
  let pool = [...new Map(lists.flat().map((c) => [c.id, c])).values()];
  if (!usable(pool)) pool = await store.listCandidates(o.goal.language, { declaredSourceIds: o.declaredSourceIds, limit: CANDIDATE_POOL });
  if (!pool.some((c) => isFeatured(c, o))) {
    const known = new Set(pool.map((c) => c.id));
    pool = [...pool, ...(await loadFeatured(store, o)).filter((c) => !known.has(c.id))];
  }
  return usable(pool) ? pool : null;
}

/** The request for one language: ranked candidates, minutes and the production task asked for. */
export function buildSessionRequest(
  o: PoolOptions & { pool: CandidateContent[]; productionMode: GeneratedProductionMode; chosenId?: string; dueWords?: number },
): GenerationRequest["sessions"][number] {
  // The content the learner picked is the only candidate; otherwise the model picks among the best.
  const chosen = o.chosenId ? o.pool.find((c) => c.id === o.chosenId && !o.excludeIds.has(c.id)) : undefined;
  const ranked = chosen ? [chosen] : rankCandidates(o.pool, rankOptions(o));
  // At A1–A2 the model is shown which words of each teaser are frequent, to pick its expressions from.
  const { language, level } = o.goal;
  const candidates =
    o.frequency && coverageTarget(language, level)
      ? ranked.map((c) => ({ ...c, frequentWords: frequentWords(language, c.summary, o.frequency!, FREQUENT_WORDS_TOP, MAX_FREQUENT_WORDS) }))
      : ranked;
  // Told to the model so it sizes the task; the final plan is made once the exercises exist.
  const estimate = planActivities({
    type: candidates[0].type,
    durationMinutes: candidates[0].durationMinutes,
    minutes: o.minutes,
    questionCount: GENERATION_LIMITS.questions.max,
    expressionCount: GENERATION_LIMITS.expressions.max,
    productionMode: o.productionMode,
    level: o.goal.productionLevel ?? o.goal.level,
    dueWords: o.dueWords ?? 0,
  });
  return {
    language: o.goal.language,
    level: o.goal.level,
    targetLevel: o.goal.targetLevel,
    productionLevel: o.goal.productionLevel ?? o.goal.level,
    focus: o.goal.focus,
    purpose: o.goal.purpose,
    topics: o.goal.topics,
    minutes: o.minutes,
    productionMode: o.productionMode,
    productionMinutes: estimate.at(-1)!.estimatedMinutes,
    candidates,
  };
}

/** The model's stress marks are never trusted: each expression gets the ones of the dictionary. */
async function checkSessionsStress(sessions: ValidatedSession[], log: (message: string) => void): Promise<ValidatedSession[]> {
  return Promise.all(
    sessions.map(async (session) => {
      const texts = await checkStress(session.language, session.expressions.map((e) => e.text), { log });
      return { ...session, expressions: session.expressions.map((e, i) => ({ ...e, text: texts[i] })) };
    }),
  );
}

/** Asks the generator, falling back to the deterministic one when it fails or returns something unusable. */
export async function generateWithFallback(
  request: GenerationRequest,
  { generator, fallback, log }: { generator: ExerciseGenerator; fallback: ExerciseGenerator; log: (message: string) => void },
): Promise<{ result: GenerationResult; sessions: ValidatedSession[]; fallbackReason: string | null }> {
  try {
    const result = await generator.generate(request);
    const sessions = await checkSessionsStress(validateGeneratedMission(result, request), log);
    return { result, sessions, fallbackReason: null };
  } catch (error) {
    const { reason, message } = describeError(error);
    log(`generation: ${generator.name} failed (${reason}): ${message}`);
    if (generator.name === fallback.name) throw error;
    const fallbackReason = `${reason}: ${message}`.slice(0, MAX_REASON_LENGTH);
    const result = await fallback.generate(request);
    return { result, sessions: validateGeneratedMission(result, request), fallbackReason };
  }
}

/**
 * A validated session with its activities planned for `minutes`, at the learner's production
 * `level`; `dueWords` is the number of words due in the language (the quiz block).
 */
export function planSession(
  session: ValidatedSession,
  minutes: number,
  { level, dueWords }: { level: CefrLevel; dueWords: number },
): PlannedSession {
  const activities = planActivities({
    type: session.content.type,
    durationMinutes: session.content.durationMinutes,
    minutes,
    questionCount: session.questions.length,
    expressionCount: session.expressions.length,
    productionMode: session.production.mode,
    level,
    dueWords,
  }).map((activity) => plannedActivitySchema.parse(activity));
  const production = activities.find((a) => a.kind === productionActivityKind(session.production.mode));
  return {
    language: session.language,
    contentId: session.content.id,
    questions: session.questions,
    expressions: session.expressions,
    // The length asked follows the minutes actually planned (none when there is no room).
    production: production
      ? { ...session.production, targetLength: productionTargetLength(session.production.mode, production.estimatedMinutes, level) }
      : session.production,
    activities,
  };
}

export function buildMeta(
  result: GenerationResult,
  { durationMs, fallbackReason, coverage }: { durationMs: number; fallbackReason: string | null; coverage?: GenerationMeta["coverage"] },
): GenerationMeta {
  return generationMetaSchema.parse({
    source: result.source,
    model: result.model,
    promptVersion: result.promptVersion,
    inputTokens: result.usage?.inputTokens ?? null,
    outputTokens: result.usage?.outputTokens ?? null,
    durationMs: Math.max(0, Math.round(durationMs)),
    fallbackReason,
    coverage,
  });
}

/**
 * Vocabulary coverage of the content chosen for each session, for the generation trace: it tells,
 * on real missions, whether the targets of `COVERAGE_TARGETS` are realistic for each language.
 */
export function measureCoverage(sessions: readonly ValidatedSession[], frequencies: ReadonlyMap<Language, FrequencyRanks>): GenerationMeta["coverage"] {
  return sessions.flatMap((session) => {
    const ranks = frequencies.get(session.language);
    if (!ranks) return [];
    const text = `${session.content.title}. ${session.content.summary}`;
    return [
      {
        language: session.language,
        contentId: session.content.id,
        top1000: lexicalCoverage(session.language, text, ranks, 1000),
        top2000: lexicalCoverage(session.language, text, ranks, 2000),
      },
    ];
  });
}

export function describeError(error: unknown): { reason: string; message: string } {
  if (error instanceof GenerationError) return { reason: error.reason, message: error.message };
  return { reason: "error", message: error instanceof Error ? error.message : String(error) };
}

type DayInput = Pick<GenerateMissionInput, "userId" | "date" | "store" | "log" | "loadFrequency" | "studyDates">;

/**
 * The goals of the day that get an authentic content: worked on that weekday and not on the beginner
 * path. The path is a refinement: when its progress cannot be read, every language gets a content.
 */
async function contentGoals(input: Pick<DayInput, "userId" | "store" | "log">, preferences: Preferences, date: DateKey) {
  const todays = goalsForDate(preferences.goals, date);
  if (!input.store.listUnitProgress || todays.every((g) => g.level !== "A1")) return todays;
  try {
    const progress = await input.store.listUnitProgress(input.userId);
    return todays.filter((goal) => !onPath(goal, progress));
  } catch (error) {
    (input.log ?? (() => {}))(`generation: no unit progress: ${describeError(error).message}`);
    return todays;
  }
}

/**
 * What the day's sessions can be built from: the usable candidates of each language worked today,
 * and the context they were chosen with. Shared by the proposals and the mission itself, so the
 * content the learner picks is among those the mission would accept. `pickedIds`: contents picked by
 * the learner, read on their own since the pools only hold the newest ones.
 */
async function loadDayPools(
  input: DayInput,
  preferences: Preferences,
  todays: Preferences["goals"],
  startedAt: Date,
  pickedIds: readonly string[] = [],
) {
  const { userId, date, store } = input;
  const log = input.log ?? (() => {});
  const excludeIds = new Set([
    ...(await store.listUsedContentIds(userId, addDays(date, -REUSE_WINDOW_DAYS))),
    ...(await store.listRefusedContentIds(userId)),
  ]);
  const declaredSourceIds = await store.listDeclaredSourceIds(userId);
  const requests = await loadMissionRequests(store, userId, date, log);
  const provisional = splitBudget(totalMinutes(todays), todays);
  const frequencies = await loadFrequencies(
    todays.map((g) => g.language),
    { load: input.loadFrequency, log },
  );
  const pools = new Map<Language, CandidateContent[]>();
  const poolOptions = new Map<Language, PoolOptions>();
  for (const [i, goal] of todays.entries()) {
    const options: PoolOptions = {
      date,
      goal,
      preferences,
      frequency: frequencies.get(goal.language),
      declaredSourceIds,
      minutes: provisional[i].minutes,
      excludeIds,
      now: startedAt,
      topic: requests[goal.language],
    };
    let pool = await loadUsablePool(store, options);
    const missing = pickedIds.filter((id) => !excludeIds.has(id) && !pool?.some((c) => c.id === id));
    if (missing.length > 0) {
      const picked = await store.listCandidates(goal.language, { ids: missing, declaredSourceIds, limit: missing.length });
      if (picked.length > 0) pool = [...(pool ?? []), ...picked];
    }
    if (pool) {
      pools.set(goal.language, pool);
      poolOptions.set(goal.language, options);
    }
  }
  return { frequencies, pools, poolOptions, excludeIds };
}

/** How many contents the learner chooses from, per language. */
const PROPOSALS = 3;
/** The proposals are drawn from this many best-ranked candidates, so variety never costs much fit. */
const PROPOSAL_WINDOW = 12;

export interface ContentProposal {
  language: Language;
  /** The act of the day in the week of this language. */
  act: WeekAct;
  /** Best first: the first one is the recommended choice, or the content the learner picked. */
  options: ContentOption[];
  /** The subject of the week; absent on the day the learner chooses freely, or without any domain. */
  subject?: Topic;
  /** The first option was picked by the learner in the reading list. */
  picked?: true;
}

/**
 * The contents the learner can choose from for today's mission, per language worked today (none on
 * a rest day or before preferences exist). One is always from the day's domain when a content of it is
 * at a level the learner can use. `pickedIds`: contents picked in the reading list, put first in their
 * language (the last one wins). Reads only: nothing is claimed or written.
 */
export async function proposeContents(
  input: DayInput & { now?: () => Date; pickedIds?: readonly string[] },
): Promise<ContentProposal[]> {
  const preferences = await input.store.getPreferences(input.userId);
  if (!preferences) return [];
  const todays = await contentGoals(input, preferences, input.date);
  if (todays.length === 0) return [];
  const pickedIds = input.pickedIds ?? [];
  const startedAt = (input.now ?? (() => new Date()))();
  const { pools, poolOptions, excludeIds } = await loadDayPools(input, preferences, todays, startedAt, pickedIds);
  const actOf = (goal: Preferences["goals"][number]) => weekStep(goal.days, studiedOn(input.studyDates, goal.language), input.date).act;
  const leads = new Map(
    await Promise.all(
      [...poolOptions].map(async ([language, options]) => {
        const found = await loadLeads(input.store, options, actOf(options.goal), input.log ?? (() => {}));
        // The pool of a chosen subject holds nothing else: with too few contents of it, the others complete the choice.
        const known = new Map([...(pools.get(language) ?? []), ...found].map((c) => [c.id, c]));
        const levels = wantedLevels(options.goal.level, preferences.difficulty);
        const enough = !options.topic || [...known.values()].filter((c) => !excludeIds.has(c.id) && levels.includes(c.difficulty)).length >= PROPOSALS;
        return [language, enough ? found : [...found, ...((await loadUsablePool(input.store, { ...options, topic: undefined })) ?? [])]] as const;
      }),
    ),
  );
  return todays.flatMap((goal) => {
    const usable = pools.get(goal.language);
    const options = poolOptions.get(goal.language);
    if (!usable || !options) return [];
    const pool = [...new Map([...usable, ...(leads.get(goal.language) ?? [])].map((c) => [c.id, c])).values()];
    const pickedId = pickedIds.findLast((id) => !excludeIds.has(id) && pool.some((c) => c.id === id));
    const picked = pool.find((c) => c.id === pickedId);
    const ranking = rankOptions(options);
    const all = leadFirst(rankCandidates(pool, { ...ranking, limit: pool.length }), ACT_TYPES[actOf(goal)], ranking);
    const featured = all.find((c) => isFeatured(c, options));
    const act = actOf(goal);
    const subject = act === "free" ? undefined : ranking.featuredTopic;
    const varied = diversePicks(all.slice(0, PROPOSAL_WINDOW), PROPOSALS, featured);
    // The subject was chosen for the week: the choice of the day is between contents of it, of the act's kind first.
    const onSubject = subject ? all.filter((c) => isFeatured(c, options)) : [];
    const alike = onSubject.filter((c) => c.type === all[0].type);
    const proposed =
      options.topic && onSubject.length > 0
        ? // Chosen by the learner: the subject comes before the kind of content, which keeps the last place when the subject has none.
          [...new Set([...alike, ...onSubject.slice(0, alike.length > 0 ? undefined : PROPOSALS - 1), ...varied])].slice(0, PROPOSALS)
        : [...new Set([...(alike[0]?.id === all[0]?.id ? alike : []), ...varied])].slice(0, PROPOSALS);
    const picks = picked ? [picked, ...proposed.filter((c) => c.id !== picked.id)].slice(0, PROPOSALS) : proposed;
    if (picks.length === 0) return [];
    return [
      {
        language: goal.language,
        act,
        ...(subject && { subject }),
        options: picks.map(({ id, type, title, sourceName, difficulty, durationMinutes, topics }) => ({
          id, type, title, sourceName, difficulty, durationMinutes, topics,
        })),
        ...(picked && { picked: true as const }),
      },
    ];
  });
}

/**
 * Writes the mission of one user and day. The row is claimed first (a unique key makes concurrent
 * requests wait rather than generate twice); once claimed, nothing may leave it in "generating":
 * every failure ends in `store.fail`. A generator failure is not a mission failure: the
 * deterministic fallback takes over and the trace says why.
 */
export async function generateMission(input: GenerateMissionInput): Promise<GenerateMissionOutcome> {
  const { userId, date, store, generator } = input;
  const fallback = input.fallback ?? createTemplateGenerator();
  const now = input.now ?? (() => new Date());
  const log = input.log ?? (() => {});

  const preferences = await store.getPreferences(userId);
  if (!preferences) return { status: "no-preferences" };

  // Only the languages worked on this weekday count; their minutes are the day's budget. A language
  // on the beginner path works on its unit instead: with only such languages, there is no content
  // mission to write (the app shows the units; nothing to generate, as on a rest day).
  const todays = await contentGoals(input, preferences, date);
  if (todays.length === 0) return { status: "rest-day" };
  const budgetMinutes = totalMinutes(todays);

  const claim = await store.claim(userId, date, budgetMinutes);
  if (!claim.claimed) {
    if (claim.status === "ready") return { status: "ready", missionId: claim.missionId, source: null };
    if (claim.status === "generating") return { status: "pending", missionId: claim.missionId };
    return { status: "failed", missionId: claim.missionId, reason: "attempts_exhausted" };
  }
  const { missionId } = claim;

  try {
    const startedAt = now();
    const chosenIds = todays.flatMap((g) => input.choices?.[g.language] ?? []);
    const { frequencies, pools, poolOptions, excludeIds } = await loadDayPools(input, preferences, todays, startedAt, chosenIds);

    const unavailable = todays.some(({ language }) => {
      const id = input.choices?.[language];
      return id !== undefined && (excludeIds.has(id) || !pools.get(language)?.some((c) => c.id === id));
    });
    if (unavailable) {
      await store.fail(missionId, CHOICE_UNAVAILABLE);
      return { status: "failed", missionId, reason: CHOICE_UNAVAILABLE };
    }

    const goals = todays.filter((g) => pools.has(g.language));
    if (goals.length === 0) {
      await store.fail(missionId, "no content");
      return { status: "no-content" };
    }

    // The whole budget goes to the languages that have content.
    const shares = splitBudget(budgetMinutes, goals);
    const dueWords = await countDueWords(store, userId, goals.map((g) => g.language), date);
    const request: GenerationRequest = generationRequestSchema.parse({
      date,
      sessions: goals.map((goal, index) =>
        buildSessionRequest({
          ...poolOptions.get(goal.language)!, // set with its pool
          minutes: shares[index].minutes,
          pool: pools.get(goal.language) ?? [],
          productionMode:
            weekStep(goal.days, studiedOn(input.studyDates, goal.language), date).act === "speak" ? "spoken" : chooseProductionMode(date, goal.days, preferences.goals.indexOf(goal)),
          chosenId: input.choices?.[goal.language],
          dueWords: dueWords.get(goal.language),
        }),
      ),
    });

    const { result, sessions, fallbackReason } = await generateWithFallback(request, { generator, fallback, log });
    const planned = sessions.map((session, index) => {
      const asked = request.sessions[index];
      return planSession(session, shares[index].minutes, {
        level: asked.productionLevel ?? asked.level,
        dueWords: dueWords.get(asked.language) ?? 0,
      });
    });
    const meta = buildMeta(result, {
      durationMs: now().getTime() - startedAt.getTime(),
      fallbackReason,
      coverage: measureCoverage(sessions, frequencies),
    });
    await store.complete(missionId, planned, meta);
    return { status: "ready", missionId, source: result.source };
  } catch (error) {
    const { reason, message } = describeError(error);
    const short = `${reason}: ${message}`.slice(0, MAX_REASON_LENGTH);
    log(`generation: mission ${missionId} failed: ${short}`);
    try {
      await store.fail(missionId, short);
    } catch (failError) {
      log(`generation: could not mark ${missionId} as failed: ${describeError(failError).message}`);
    }
    return { status: "failed", missionId, reason: short };
  }
}
