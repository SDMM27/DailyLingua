import { sourceTraits, type SourceTraits } from "@/lib/content/source-traits";
import { targetLevel, wantedLevels } from "@/lib/domain/levels";
import { coveragePenalty, coverageTarget, lexicalCoverage, type FrequencyRanks } from "@/lib/domain/frequency";
import type { CandidateContent } from "@/lib/schemas/generation";
import { CEFR_LEVELS, type CefrLevel, type ContentType, type Language } from "@/lib/schemas/common";
import { isUnwantedPolitics } from "@/lib/domain/topic-mix";
import type { DifficultyMode, Topic } from "@/lib/schemas/preferences";

const MS_PER_DAY = 86_400_000;
const MAX_AGE_DAYS = 14;
/** Nothing records what was shown: past this age, a content has probably been proposed already. */
const NEW_FOR_DAYS = 2;
/** Points off a new content of the learner's domains, at most one level away from the level aimed at. */
const NEW_CONTENT_BONUS = 5;
/** Points off a source made for learners (explained in French or English, or for children), at A1–A2. */
const LEARNER_SOURCE_BONUS = 3;
/** Points for a content outside the learner's domains, or about politics they did not choose. */
const OFF_INTEREST_PENALTY = 9;
/** Points for a content whose domains are not known (not classified yet, or none fits). */
const UNKNOWN_TOPIC_PENALTY = 5;
/** Points off a content of the day's domain. */
const FEATURED_TOPIC_BONUS = 5;

// Lives in the domain (the topic choice needs it too); re-exported for the callers of this module.
export { targetLevel };

export interface RankOptions {
  level: CefrLevel;
  difficulty: DifficultyMode;
  contentTypes: ContentType[];
  /** Time available for this language today. */
  minutes: number;
  excludeIds: ReadonlySet<string>;
  now: Date;
  /** Default 5. */
  limit?: number;
  /**
   * Word frequencies of the language: at A1–A2, the vocabulary of the title and teaser is part of
   * the score. Absent, or at B1 and above, nothing changes.
   */
  frequency?: { language: Language; ranks: FrequencyRanks };
  /** The learner's domains for this language. Absent or empty: the domains do not count. */
  interests?: readonly Topic[];
  /** The domain put forward today (asked for, or the day's turn), one of `interests`. */
  featuredTopic?: Topic;
  /** Traits of a source from its key; default: the catalogue. */
  traitsOf?: (sourceKey: string | null | undefined) => SourceTraits;
}

/** A source made for learners: explained in French or English, or for children. */
function isLearnerSource({ instructionLanguage, audience }: SourceTraits): boolean {
  return instructionLanguage === "fr" || instructionLanguage === "en" || audience === "children";
}

/**
 * Orders candidates best first. Pure and deterministic, so the same inputs always give the same
 * request. Score (lower is better): level fit weighs most, then type preference, then whether the
 * content fits in the time, then freshness (capped, so an old but well-fitting content still wins).
 * New contents of the learner's domains get a bonus, so that the same one is not recommended day after day.
 * The learner's domains count for almost one CEFR level, so that daily news outside them does not win
 * on freshness alone; the domain put forward today gets a bonus.
 * At A1–A2 two more terms, both under one CEFR level (10 points) so the level keeps priority: up to
 * 6 points when the words of the title and teaser are less frequent than the target, and a bonus
 * for sources made for learners.
 */
export function rankCandidates(candidates: CandidateContent[], options: RankOptions): CandidateContent[] {
  const wanted = CEFR_LEVELS.indexOf(targetLevel(options.level, options.difficulty));
  const types = new Set(options.contentTypes);
  const target = options.frequency ? coverageTarget(options.frequency.language, options.level) : null;
  const traitsOf = options.traitsOf ?? sourceTraits;

  function publishedMs(candidate: CandidateContent): number | null {
    return candidate.publishedAt ? new Date(candidate.publishedAt).getTime() : null;
  }

  function ageDays(candidate: CandidateContent): number {
    const published = publishedMs(candidate);
    if (published === null) return MAX_AGE_DAYS;
    return Math.min(MAX_AGE_DAYS, Math.max(0, (options.now.getTime() - published) / MS_PER_DAY));
  }

  function levelDistance(candidate: CandidateContent): number {
    return Math.abs(CEFR_LEVELS.indexOf(candidate.difficulty) - wanted);
  }

  function freshness(candidate: CandidateContent): number {
    const age = ageDays(candidate);
    const interests = options.interests ?? [];
    const ofInterest =
      interests.length === 0 ||
      (candidate.topics.some((t) => interests.includes(t)) && !isUnwantedPolitics(candidate.topics, interests));
    return age - (age <= NEW_FOR_DAYS && ofInterest && levelDistance(candidate) <= 1 ? NEW_CONTENT_BONUS : 0);
  }

  /** Vocabulary terms of the score (A1–A2 only). */
  function learnerFit(candidate: CandidateContent): number {
    if (!options.frequency || !target) return 0;
    const coverage = lexicalCoverage(options.frequency.language, `${candidate.title}. ${candidate.summary}`, options.frequency.ranks, target.top);
    return coveragePenalty(coverage, target) - (isLearnerSource(traitsOf(candidate.sourceKey)) ? LEARNER_SOURCE_BONUS : 0);
  }

  /** Domain term of the score. */
  function interestFit({ topics }: CandidateContent): number {
    const interests = options.interests ?? [];
    if (interests.length === 0) return 0;
    if (topics.length === 0) return UNKNOWN_TOPIC_PENALTY;
    if (isUnwantedPolitics(topics, interests) || !topics.some((t) => interests.includes(t))) return OFF_INTEREST_PENALTY;
    return options.featuredTopic && topics.includes(options.featuredTopic) ? -FEATURED_TOPIC_BONUS : 0;
  }

  function score(candidate: CandidateContent): number {
    return (
      interestFit(candidate) +
      learnerFit(candidate) +
      10 * levelDistance(candidate) +
      (types.has(candidate.type) ? 0 : 6) +
      (candidate.durationMinutes > options.minutes * 0.6 ? 4 : 0) +
      freshness(candidate)
    );
  }

  return candidates
    .filter((c) => !options.excludeIds.has(c.id))
    .map((candidate) => ({ candidate, score: score(candidate), published: publishedMs(candidate) ?? -Infinity }))
    .sort((a, b) => {
      if (a.score !== b.score) return a.score - b.score;
      if (a.published !== b.published) return a.published > b.published ? -1 : 1;
      return a.candidate.id < b.candidate.id ? -1 : a.candidate.id > b.candidate.id ? 1 : 0;
    })
    .slice(0, options.limit ?? 5)
    .map((entry) => entry.candidate);
}

/** What the learner is shown to choose from: kept apart from the model's fields. */
export type ContentOption = Pick<CandidateContent, "id" | "type" | "title" | "sourceName" | "difficulty" | "durationMinutes" | "topics">;

/**
 * Picks `size` contents among ranked candidates (best first) so that the choice is a real one: the
 * best stays first (it is the recommended one), then each next pick prefers a main domain or a type not
 * yet offered, then a source not yet offered, and keeps the ranking order otherwise. `reserved` (the best
 * content of the day's domain) is always among the picks, even when it is not in `ranked`. Pure and deterministic.
 */
export function diversePicks(ranked: readonly CandidateContent[], size = 3, reserved?: CandidateContent): CandidateContent[] {
  const picks = ranked.slice(0, 1);
  if (reserved && picks.length < size && picks[0]?.id !== reserved.id) picks.push(reserved);
  const rest = ranked.filter((c) => !picks.some((p) => p.id === c.id));
  while (picks.length < size && rest.length > 0) {
    const types = new Set(picks.map((c) => c.type));
    const sources = new Set(picks.map((c) => c.sourceName));
    const topics = new Set(picks.map((c) => c.topics[0]));
    const novelty = (c: CandidateContent) =>
      (c.topics.length > 0 && !topics.has(c.topics[0]) ? 2 : 0) + (types.has(c.type) ? 0 : 2) + (sources.has(c.sourceName) ? 0 : 1);
    let best = 0;
    for (let i = 1; i < rest.length; i++) if (novelty(rest[i]) > novelty(rest[best])) best = i;
    picks.push(...rest.splice(best, 1));
  }
  return picks;
}

/**
 * Puts first the content that leads the day: the best-ranked one of the act's `types`, or a video when there
 * is none (watching is the heart of the week at every level). One of the week's domain comes before the others.
 * `ranked`: best first, already without the used contents. A content more than one level away from the level
 * aimed at never leads, nor one outside the learner's domains (unless its domains are not known), about
 * politics they did not choose, or of a type they left out. The order of the others does not change.
 */
export function leadFirst(
  ranked: readonly CandidateContent[],
  types: readonly ContentType[],
  options: Pick<RankOptions, "level" | "difficulty" | "contentTypes" | "interests" | "featuredTopic">,
): CandidateContent[] {
  const levels = wantedLevels(options.level, options.difficulty);
  const interests = options.interests ?? [];
  const suits = ({ topics }: CandidateContent) =>
    interests.length === 0 || topics.length === 0 || (topics.some((t) => interests.includes(t)) && !isUnwantedPolitics(topics, interests));
  for (const wanted of [types, ["video"] as const]) {
    const leads = ranked.filter(
      (c) => (wanted as readonly ContentType[]).includes(c.type) && options.contentTypes.includes(c.type) && levels.includes(c.difficulty) && suits(c),
    );
    const lead = leads.find((c) => options.featuredTopic && c.topics.includes(options.featuredTopic)) ?? leads[0];
    if (lead) return [lead, ...ranked.filter((c) => c.id !== lead.id)];
  }
  return [...ranked];
}
