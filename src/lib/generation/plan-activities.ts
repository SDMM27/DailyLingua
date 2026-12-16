import { workedDaysBefore } from "@/lib/domain/schedule";
import { CEFR_LEVELS, type CefrLevel, type ContentType, type DateKey } from "@/lib/schemas/common";
import type { GeneratedProductionMode, PlannedActivity, ProductionMode } from "@/lib/schemas/generation";
import type { ActivityKind } from "@/lib/schemas/mission";

/**
 * Writing or spoken (written, then said aloud). It alternates with each day the language is worked
 * (`days`, ISO weekdays; counted from a fixed Monday by `workedDaysBefore`), so a language worked
 * on Monday and Wednesday still gets both modes, and with the language's `position` in the
 * learner's list (not among the languages of the day, so it does not move when others rest): two
 * languages of the same day get different modes when their positions differ by one.
 * Deterministic: no state to store.
 */
export function chooseProductionMode(date: DateKey, days: readonly number[], position: number): GeneratedProductionMode {
  return (workedDaysBefore(days, date) + position) % 2 === 0 ? "writing" : "spoken";
}

/** A spoken production is written first, so its activity is a writing one (ticked on correction). */
export function productionActivityKind(mode: ProductionMode): ActivityKind {
  return mode === "speaking" ? "speaking" : "writing";
}

const CONSUME: Record<ContentType, { kind: ActivityKind; title: string }> = {
  article: { kind: "reading", title: "Lire l’article" },
  podcast: { kind: "listening", title: "Écouter l’épisode" },
  video: { kind: "watching", title: "Regarder la vidéo" },
  interview: { kind: "listening", title: "Écouter l’interview" },
};

/** Share of the time given to the content itself; the rest goes to the exercises. */
const CONSUME_SHARE = 0.45;

/**
 * Production pace and size by CEFR level (production level). `rate`: words per minute of writing,
 * thinking included; `minWords`: the least a task asks for at that level (CEFR written production:
 * short simple phrases at A1, a detailed argued text at B2); `writingCap` / `spokenCap`: most minutes
 * the task takes. An exercise is never stretched beyond its cap: time beyond every cap is left unplanned.
 */
const PRODUCTION_BY_LEVEL: Record<CefrLevel, { rate: number; minWords: number; writingCap: number; spokenCap: number }> = {
  A1: { rate: 5, minWords: 20, writingCap: 8, spokenCap: 6 },
  A2: { rate: 7, minWords: 40, writingCap: 10, spokenCap: 8 },
  B1: { rate: 9, minWords: 80, writingCap: 15, spokenCap: 10 },
  B2: { rate: 11, minWords: 150, writingCap: 20, spokenCap: 12 },
  C1: { rate: 12, minWords: 200, writingCap: 25, spokenCap: 15 },
  C2: { rate: 13, minWords: 250, writingCap: 25, spokenCap: 15 },
};

/** From B2 the production task asks to argue and nuance (CEFR: a clear, detailed, argued text), not to summarise. */
export function asksArgument(level: CefrLevel): boolean {
  return CEFR_LEVELS.indexOf(level) >= CEFR_LEVELS.indexOf("B2");
}

/** Most minutes a production task takes at this level. */
export function productionCap(mode: GeneratedProductionMode, level: CefrLevel): number {
  const row = PRODUCTION_BY_LEVEL[level];
  return mode === "spoken" ? row.spokenCap : row.writingCap;
}

export interface PlanInput {
  type: ContentType;
  durationMinutes: number;
  /** Time for this language today. */
  minutes: number;
  questionCount: number;
  expressionCount: number;
  productionMode: GeneratedProductionMode;
  /** Level of the production task: sets its pace, minimum length and cap. */
  level: CefrLevel;
  /** Words due in the language: the typed quiz block exists only when there are some. */
  dueWords: number;
}

/** Pace of the typed vocabulary quiz, and the most minutes it takes. */
export const RECALL_WORDS_PER_MINUTE = 2;
export const RECALL_MAX_MINUTES = 10;

/** Number of words the quiz asks for in the minutes it was given. */
export function recallTarget(minutes: number): number {
  return minutes * RECALL_WORDS_PER_MINUTE;
}

/** Spoken: about half of the activity is writing, the other half is saying it aloud. */
const SPOKEN_WRITING_SHARE = 1 / 2;

const roundTo5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

/**
 * Length asked for the production task, from the minutes it was given and the learner's level:
 * the words written at the level's pace, never less than the level's minimum ("155–200 mots" for
 * 14 minutes at B2). A spoken task counts only the half of the minutes spent writing, and half the
 * minimum. Set by the app, in French like the rest of the interface, never by the model.
 */
export function productionTargetLength(mode: GeneratedProductionMode, minutes: number, level: CefrLevel): string {
  const { rate, minWords } = PRODUCTION_BY_LEVEL[level];
  const spoken = mode === "spoken";
  const writingMinutes = spoken ? minutes * SPOKEN_WRITING_SHARE : minutes;
  const floor = spoken ? minWords / 2 : minWords;
  const low = roundTo5(Math.max(floor, writingMinutes * rate));
  const high = Math.max(low + 10, roundTo5(low * 1.3));
  return `${low}–${high} mots`;
}

/** Integer split of `total` in proportion to `weights` (largest remainder), ties to the first. */
function proportional(total: number, weights: number[]): number[] {
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const exact = weights.map((w) => (total * w) / weightSum);
  const parts = exact.map(Math.floor);
  let leftover = total - parts.reduce((a, b) => a + b, 0);
  const order = exact
    .map((value, i) => ({ i, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.i - b.i);
  for (const { i } of order) {
    if (leftover === 0) break;
    parts[i] += 1;
    leftover -= 1;
  }
  return parts;
}

/**
 * Splits `total` in proportion to `weights` without exceeding `caps`: what a capped activity cannot
 * take is shared again among the others. Every part is >= 1 (callers ensure total >= parts and
 * caps >= 1); the sum is min(total, sum of caps).
 */
function fill(total: number, weights: number[], caps: number[]): number[] {
  const parts = weights.map(() => 0);
  let open = weights.map((_, i) => i);
  let left = Math.min(total, caps.reduce((a, b) => a + b, 0));
  while (left > 0 && open.length > 0) {
    const shares = proportional(
      left,
      open.map((i) => weights[i]),
    );
    open.forEach((i, k) => (parts[i] += shares[k]));
    left = 0;
    for (const i of open) {
      if (parts[i] > caps[i]) {
        left += parts[i] - caps[i];
        parts[i] = caps[i];
      }
    }
    open = open.filter((i) => parts[i] < caps[i]);
  }
  // A proportional share can round to 0: take the minute from the largest share.
  for (let i = 0; i < parts.length; i++) {
    while (parts[i] < 1) {
      const donor = parts.indexOf(Math.max(...parts));
      parts[donor] -= 1;
      parts[i] += 1;
    }
  }
  return parts;
}

/**
 * Activities of one session, in the order the learner does them. The app decides minutes and
 * titles, never the model. Estimated minutes are integers >= 1 and add up to `minutes` (as soon as
 * there is room for at least two activities) unless every exercise reached its cap; when time is
 * short, exercises are dropped (vocabulary first) rather than shrunk below one minute.
 */
export function planActivities(input: PlanInput): PlannedActivity[] {
  const consume = CONSUME[input.type];
  const consumeMinutes = Math.min(input.durationMinutes, Math.max(1, Math.round(input.minutes * CONSUME_SHARE)));
  const remaining = Math.max(0, input.minutes - consumeMinutes);

  const exercises: { kind: ActivityKind; title: string; weight: number; cap: number }[] = [];
  if (input.questionCount > 0) {
    exercises.push({ kind: "comprehension", title: "Questions sur l’accroche", weight: 3, cap: 2 + input.questionCount });
  }
  if (input.expressionCount > 0) {
    exercises.push({
      kind: "vocabulary",
      title:
        input.expressionCount === 1 ? "1 expression à retenir" : `${input.expressionCount} expressions à retenir`,
      weight: 2,
      cap: 1 + input.expressionCount,
    });
  }
  if (input.dueWords > 0) {
    exercises.push({
      kind: "recall",
      title: "Quiz de vocabulaire",
      weight: 2,
      cap: Math.min(RECALL_MAX_MINUTES, Math.ceil(input.dueWords / RECALL_WORDS_PER_MINUTE)),
    });
  }
  exercises.push(
    input.productionMode === "writing"
      ? { kind: productionActivityKind("writing"), title: "Écrire un court texte", weight: 4, cap: productionCap("writing", input.level) }
      : { kind: productionActivityKind("spoken"), title: "Écrire puis dire à voix haute", weight: 4, cap: productionCap("spoken", input.level) },
  );

  // Not enough time for all of them: drop vocabulary, then the quiz, then comprehension.
  for (const droppable of ["vocabulary", "recall", "comprehension"] as const) {
    if (remaining >= exercises.length) break;
    const at = exercises.findIndex((e) => e.kind === droppable);
    if (at !== -1) exercises.splice(at, 1);
  }

  const activities: PlannedActivity[] = [
    { kind: consume.kind, title: consume.title, estimatedMinutes: consumeMinutes },
  ];
  if (remaining < exercises.length) return activities;

  const minutes = fill(
    remaining,
    exercises.map((e) => e.weight),
    exercises.map((e) => e.cap),
  );
  exercises.forEach((e, i) => {
    const activity = { kind: e.kind, title: e.title, estimatedMinutes: minutes[i] };
    // The quiz opens the session: recalling words warms up before the content.
    if (e.kind === "recall") activities.unshift(activity);
    else activities.push(activity);
  });
  return activities;
}
