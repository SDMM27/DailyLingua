import type { Gloss, Unit, UnitItem, UnitLessonId, UnitProgress, UnitStep } from "@/lib/schemas/unit";
import type { Language } from "@/lib/schemas/common";
import { normalizeGrammarAnswer } from "./grammar";

/**
 * Beginner path units: grading, steps and progress (ported from the rewrite: `packages/core/src/units/grade.ts`,
 * `apps/web/src/lib/units/flow.ts`, `words.ts`). Pure, no React.
 */

export interface UnitItemGrade {
  correct: boolean;
  /** Right once accents are ignored: accepted, but the correction shows the accents. */
  nearMiss: boolean;
}

const stripAccents = (text: string) => text.normalize("NFD").replace(/\p{M}+/gu, "").normalize("NFC");

/** Typed answers, with the old app's normalisation; an accent-only slip is accepted as a near miss (lenient tolerance). */
function gradeTypedAnswer(language: Language, answer: string, accept: readonly string[]): UnitItemGrade {
  const given = normalizeGrammarAnswer(language, answer).replace(/[,—–-]/g, " ").replace(/\s+/g, " ").trim();
  const keys = accept.map((key) => normalizeGrammarAnswer(language, key).replace(/[,—–-]/g, " ").replace(/\s+/g, " ").trim());
  if (keys.includes(given)) return { correct: true, nearMiss: false };
  if (keys.some((key) => stripAccents(key) === stripAccents(given))) return { correct: true, nearMiss: true };
  return { correct: false, nearMiss: false };
}

function gradeMatch(pairCount: number, answer: string): boolean {
  const entries = answer.split(",").map((entry) => entry.trim());
  if (entries.length !== pairCount) return false;
  const seen = new Set<number>();
  for (const entry of entries) {
    const parts = /^(\d+):(\d+)$/.exec(entry);
    if (!parts) return false;
    const left = Number(parts[1]);
    if (left !== Number(parts[2]) || left >= pairCount || seen.has(left)) return false;
    seen.add(left);
  }
  return true;
}

/** Grades one item: option id (`mcq`, `listen_mcq`), tiles joined by a space (`order`), typed text, or `"0:2,1:0"` (`match`). */
export function gradeUnitItem(language: Language, item: UnitItem, answer: string): UnitItemGrade {
  switch (item.kind) {
    case "mcq":
    case "listen_mcq":
      return { correct: answer === item.answer, nearMiss: false };
    case "order":
      return gradeTypedAnswer(language, answer, [item.answer, ...item.accept]);
    case "cloze":
    case "type":
      return gradeTypedAnswer(language, answer, item.accept);
    case "match":
      return { correct: gradeMatch(item.pairs.length, answer), nearMiss: false };
  }
}

export interface UnitAttempt {
  itemId: string;
  correct: boolean;
}

/** Whether a step is validated: every item answered, and the share right on the last try reaches the step's threshold. */
export function stepValidated(unit: Pick<Unit, "lessons">, lesson: UnitLessonId, step: UnitStep, attempts: readonly UnitAttempt[]): boolean {
  const config = unit.lessons.find((entry) => entry.id === lesson)?.steps.find((entry) => entry.step === step);
  if (!config) return false;
  const last = new Map<string, boolean>();
  for (const attempt of attempts) last.set(attempt.itemId, attempt.correct);
  const ids = [...new Set(config.itemIds)];
  if (ids.length === 0) return true;
  if (ids.some((id) => !last.has(id))) return false;
  return ids.filter((id) => last.get(id) === true).length / ids.length >= config.threshold - 1e-9;
}

export type UnitTestGrade =
  | { valid: true; score: number; total: number; passed: boolean; missed: string[] }
  | { valid: false; itemId: string };

/** Grades the test (on the server too): a missing answer counts wrong; an item outside the test, or twice, is invalid. */
export function gradeUnitTest(unit: Pick<Unit, "language" | "items" | "test">, answers: readonly { itemId: string; answer: string }[]): UnitTestGrade {
  const inTest = new Set(unit.test.itemIds);
  const given = new Map<string, string>();
  for (const { itemId, answer } of answers) {
    if (!inTest.has(itemId) || given.has(itemId)) return { valid: false, itemId };
    given.set(itemId, answer);
  }
  const items = new Map(unit.items.map((item) => [item.id, item]));
  const missed = unit.test.itemIds.filter((id) => {
    const item = items.get(id);
    const answer = given.get(id);
    return !(item && answer !== undefined && gradeUnitItem(unit.language, item, answer).correct);
  });
  const total = unit.test.itemIds.length;
  return { valid: true, score: total - missed.length, total, passed: total - missed.length >= unit.test.passScore, missed };
}

// ---- Steps and progress ----

export interface FlatStep {
  lesson: UnitLessonId;
  step: UnitStep;
  key: string;
}

export const stepKey = (lesson: UnitLessonId, step: UnitStep) => `${lesson}:${step}`;

export function flatSteps(unit: Pick<Unit, "lessons">): FlatStep[] {
  return unit.lessons.flatMap((lesson) => lesson.steps.map(({ step }) => ({ lesson: lesson.id, step, key: stepKey(lesson.id, step) })));
}

function stepDone(step: FlatStep, progress: UnitProgress | null): boolean {
  if (!progress) return false;
  if (step.step === "test") return progress.passedAt !== null;
  return Object.hasOwn(progress.steps, step.key);
}

/** Index of the first step not done yet; 0 when the unit is finished (a review starts over). */
export function firstOpenStep(unit: Pick<Unit, "lessons">, progress: UnitProgress | null): number {
  const index = flatSteps(unit).findIndex((step) => !stepDone(step, progress));
  return index < 0 ? 0 : index;
}

export function unitFinished(unit: Pick<Unit, "lessons">, progress: UnitProgress | null): boolean {
  return flatSteps(unit).every((step) => stepDone(step, progress));
}

export function unitStarted(unit: Pick<Unit, "lessons">, progress: UnitProgress | null): boolean {
  return flatSteps(unit).some((step) => stepDone(step, progress));
}

/** The items of a step; for the test, the test's items. */
export function stepItems(unit: Pick<Unit, "lessons" | "items" | "test">, lesson: UnitLessonId, step: UnitStep): UnitItem[] {
  const byId = new Map(unit.items.map((item) => [item.id, item]));
  const ids = step === "test" ? unit.test.itemIds : (unit.lessons.find((entry) => entry.id === lesson)?.steps.find((entry) => entry.step === step)?.itemIds ?? []);
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** The words of a unit for « Mes mots »: the new glossed forms (names of people and places are not new), with their meaning in context. */
export function unitVocabulary(unit: Unit): { term: string; translation: string; example: string | null }[] {
  if (unit.kind === "assessment") return []; // a bilan teaches no new words
  const seen = new Set<string>();
  return unit.dialogue.glosses.flatMap((gloss) => {
    if (!gloss.isNew || seen.has(gloss.form.toLowerCase())) return [];
    seen.add(gloss.form.toLowerCase());
    const line = unit.dialogue.lines.find((entry) => segmentLine(entry.text, [gloss]).some((segment) => segment.gloss));
    return [{ term: gloss.form, translation: gloss.meaning.fr.slice(0, 200), example: line?.text ?? null }];
  });
}
/** Deterministic PRNG (mulberry32) seeded from a string, so a shuffle is stable between renders. */
function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A shuffled copy of `values`, never in the original order when there is more than one value. */
export function seededShuffle<T>(values: readonly T[], seed: string): T[] {
  const random = seededRandom(seed);
  const result = [...values];
  for (let attempt = 0; attempt < 4; attempt++) {
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j]!, result[i]!];
    }
    if (result.length < 2 || result.some((value, index) => value !== values[index])) break;
  }
  return result;
}

export interface Tile {
  id: string;
  text: string;
}

/** The tiles of an `order` item (its tokens and its distractors), in a stable shuffled order. */
export function orderTiles(item: Extract<UnitItem, { kind: "order" }>): Tile[] {
  const tiles = [...item.tokens, ...item.distractors].map((text, index) => ({ id: `t${index}`, text }));
  return seededShuffle(tiles, item.id);
}

/** The sentence a learner built from tiles, as `gradeUnitItem` expects it (tokens joined by a space). */
export function sentenceOf(tiles: readonly Tile[]): string {
  return tiles.map((tile) => tile.text).join(" ");
}

const bare = (word: string) => word.replace(/\p{P}+$/u, "");

/** The built tiles that are not where an accepted sentence has them (to mark them after a wrong try); end punctuation is ignored, as in the grading. */
export function misplacedTiles(item: Extract<UnitItem, { kind: "order" }>, placed: readonly Tile[]): Set<string> {
  const accepted = [item.answer, ...item.accept].map((sentence) => sentence.split(/\s+/).map(bare));
  const wrong = new Set<string>();
  placed.forEach((tile, index) => {
    if (!accepted.some((words) => words[index] === bare(tile.text))) wrong.add(tile.id);
  });
  return wrong;
}

/** The right-hand column of a `match` item: the indices of its pairs, in a stable shuffled order. */
export function matchRightOrder(item: Extract<UnitItem, { kind: "match" }>): number[] {
  return seededShuffle(item.pairs.map((_, index) => index), item.id);
}

/** `"0:2,1:0,…"`, sorted by left index: the answer format of `match`. */
export function serializeMatch(pairing: Readonly<Record<number, number>>): string {
  return Object.entries(pairing)
    .map(([left, right]) => [Number(left), right] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([left, right]) => `${left}:${right}`)
    .join(",");
}

/** What a missed item expects, as text: the target-language sentence where there is one. `null` when there is none to show. */
export function expectedText(item: UnitItem): string | null {
  switch (item.kind) {
    case "mcq":
    case "listen_mcq":
      return item.options.find((option) => option.id === item.answer)?.text ?? null;
    case "order":
      return item.answer;
    case "cloze":
      return `${item.before}${item.accept[0] ?? ""}${item.after}`.trim();
    case "type":
      return item.accept[0] ?? null;
    case "match":
      return item.pairs.map((pair) => `${pair.left} · ${pair.right.fr}`).join("\n");
  }
}


// ---- Glossed words of a line ----

/** A piece of a line: plain text, or a word of the unit's glossary (a button on screen). */
export type Segment = { text: string; gloss?: Gloss };

/** Combining acute accent: the stress mark of Russian. */
const ACUTE = String.fromCharCode(0x301);

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The pattern of a gloss form: case-insensitive, and an acute accent (the stress mark of Russian, U+0301) may follow
 * any letter, so `привет` matches `приве́т`. Fixed expressions with spaces match as one word.
 */
function formPattern(form: string): string {
  return [...form.replaceAll(ACUTE, "").normalize("NFC")].map((char) => `${escape(char)}${ACUTE}?`).join("");
}

/**
 * Cuts a line into plain pieces and glossed words. A word is glossed when it is (or is part of a fixed expression
 * that is) a `form` of the unit's glossary, whole (not inside a longer word). The longest form wins.
 */
export function segmentLine(text: string, glosses: readonly Gloss[]): Segment[] {
  const normalized = text.normalize("NFC");
  const matchers = [...glosses]
    .sort((a, b) => b.form.length - a.form.length)
    .map((gloss) => ({ gloss, pattern: new RegExp(`(?<![\\p{L}\\p{N}])${formPattern(gloss.form)}(?![\\p{L}\\p{N}])`, "iuy") }));
  const segments: Segment[] = [];
  let plain = "";
  let index = 0;
  while (index < normalized.length) {
    let found: { gloss: Gloss; length: number } | null = null;
    for (const { gloss, pattern } of matchers) {
      pattern.lastIndex = index;
      const match = pattern.exec(normalized);
      if (match && match.index === index && match[0].length > 0) {
        found = { gloss, length: match[0].length };
        break;
      }
    }
    if (found) {
      if (plain) segments.push({ text: plain });
      plain = "";
      segments.push({ text: normalized.slice(index, index + found.length), gloss: found.gloss });
      index += found.length;
    } else {
      plain += normalized[index];
      index += 1;
    }
  }
  if (plain) segments.push({ text: plain });
  return segments;
}
