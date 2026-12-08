import {
  PINYIN_PRACTICE_LENGTH,
  PINYIN_SYLLABLE_ID,
  type PinyinCourse,
  type PinyinExercise,
  type PinyinGroup,
  type PinyinWord,
} from "@/lib/schemas/pinyin";
import { seededRandom } from "./alphabet";

/** Tone marks by vowel, tones 1 to 4. */
const MARKS: Record<string, readonly string[]> = {
  a: ["ā", "á", "ǎ", "à"],
  e: ["ē", "é", "ě", "è"],
  i: ["ī", "í", "ǐ", "ì"],
  o: ["ō", "ó", "ǒ", "ò"],
  u: ["ū", "ú", "ǔ", "ù"],
  ü: ["ǖ", "ǘ", "ǚ", "ǜ"],
};
const UNMARK = new Map(Object.entries(MARKS).flatMap(([vowel, marks]) => marks.map((mark, i) => [mark, { vowel, tone: i + 1 }] as const)));

/** Splits numbered pinyin ("zhong1", "lv4") into its toneless spelling with ü ("zhong", "lü") and its tone (5 = neutral). */
export function splitSyllable(id: string): { base: string; tone: number } {
  if (!PINYIN_SYLLABLE_ID.test(id)) throw new Error(`Not a numbered syllable: ${id}`);
  return { base: id.slice(0, -1).replaceAll("v", "ü"), tone: Number(id.slice(-1)) };
}

/**
 * Puts the tone mark on the right vowel: on a or e if there is one, on the o of « ou », else on the last
 * vowel (« liù », « guì »). Tone 5 (neutral) has no mark.
 */
export function markTone(base: string, tone: number): string {
  if (tone < 1 || tone > 4) return base;
  let index = base.search(/[ae]/);
  if (index < 0) index = base.indexOf("ou");
  if (index < 0) {
    for (let i = base.length - 1; i >= 0; i--) {
      if ("iouü".includes(base[i]!)) {
        index = i;
        break;
      }
    }
  }
  if (index < 0) return base;
  return base.slice(0, index) + MARKS[base[index]!]![tone - 1] + base.slice(index + 1);
}

/** Numbered pinyin ("zhong1") as written ("zhōng"). */
export function syllableLabel(id: string): string {
  const { base, tone } = splitSyllable(id);
  return markTone(base, tone);
}

/** The tone of a written syllable ("hǎo" → 3, "ma" → 5) and its toneless spelling. */
export function readSyllable(written: string): { base: string; tone: number } {
  let tone = 5;
  const base = [...written.normalize("NFC")]
    .map((char) => {
      const found = UNMARK.get(char.toLowerCase());
      if (!found) return char;
      tone = found.tone;
      return char === char.toLowerCase() ? found.vowel : found.vowel.toUpperCase();
    })
    .join("");
  return { base, tone };
}

/** The four tones of a syllable as written, plus the neutral one when it is the answer (4 options at most). */
function toneOptions(base: string, answerTone: number): string[] {
  const tones = answerTone === 5 ? [1, 2, 3, 5] : [1, 2, 3, 4];
  return tones.map((tone) => markTone(base, tone));
}

/**
 * Tone changes of Mandarin, applied to the citation tones of a word: 3 + 3 → 2 + 3 (from left to right,
 * enough for two- and three-syllable words), 不 before a 4th tone → 2nd, 一 before a 4th tone → 2nd and before
 * the others → 4th (not at the end of a word: 第一, 十一 keep their 1st tone).
 */
export function spokenTones(hanzi: string, tones: readonly number[]): number[] {
  const chars = [...hanzi];
  const result = [...tones];
  for (let i = 0; i < result.length - 1; i++) {
    const next = tones[i + 1]!;
    if (chars[i] === "不" && tones[i] === 4 && next === 4) result[i] = 2;
    else if (chars[i] === "一" && tones[i] === 1 && i === 0) result[i] = next === 4 || next === 5 ? 2 : 4;
    else if (result[i] === 3 && next === 3) result[i] = 2;
  }
  return result;
}

/** Public path of a clip: a syllable (`zhong1`) or a word (`w-nihao`). */
export function pinyinAudioPath(language: string, clip: string): string {
  return `/pinyin-audio/${language}/${clip}.mp3`;
}

type Random = () => number;

function shuffled<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function withAnswer(answer: string, options: readonly string[], random: Random): { options: string[]; answer: number } {
  const list = shuffled([...new Set([answer, ...options])].slice(0, 4), random);
  return { options: list, answer: list.indexOf(answer) };
}

function hearTone(course: PinyinCourse, id: string, random: Random): PinyinExercise {
  const { base, tone } = splitSyllable(id);
  const { options, answer } = withAnswer(markTone(base, tone), toneOptions(base, tone), random);
  return { type: "hear-tone", audio: pinyinAudioPath(course.language, id), shown: base, options, answer };
}

function hearSyllable(course: PinyinCourse, set: readonly string[], random: Random): PinyinExercise {
  const id = set[Math.floor(random() * set.length)]!;
  const { options, answer } = withAnswer(syllableLabel(id), set.map(syllableLabel), random);
  return { type: "hear-syllable", audio: pinyinAudioPath(course.language, id), options, answer };
}

function hearSandhi(course: PinyinCourse, word: PinyinWord & { sandhi: NonNullable<PinyinWord["sandhi"]> }, random: Random): PinyinExercise {
  const syllables = word.pinyin.split(" ");
  const written = syllables[word.sandhi.index]!;
  const { base } = readSyllable(written);
  const heard = markTone(base, word.sandhi.tone);
  const { options, answer } = withAnswer(heard, toneOptions(base, word.sandhi.tone), random);
  return {
    type: "hear-sandhi",
    audio: pinyinAudioPath(course.language, `w-${word.id}`),
    hanzi: word.hanzi,
    // The asked syllable is blanked: for 不 and 一 the written form would give the answer away.
    written: syllables.map((s, i) => (i === word.sandhi.index ? "＿" : s)).join(" "),
    syllable: [...word.hanzi][word.sandhi.index] ?? written,
    options,
    answer,
  };
}

function readPinyin(course: PinyinCourse, word: PinyinWord, others: readonly PinyinWord[], random: Random): PinyinExercise {
  // Wrong clips: words of the same length first, they are the ones a learner confuses.
  const syllables = word.pinyin.split(" ").length;
  const candidates = shuffled(others.filter((w) => w.id !== word.id), random).sort(
    (a, b) => Math.abs(a.pinyin.split(" ").length - syllables) - Math.abs(b.pinyin.split(" ").length - syllables),
  );
  const path = (w: PinyinWord) => pinyinAudioPath(course.language, `w-${w.id}`);
  const { options, answer } = withAnswer(path(word), candidates.slice(0, 2).map(path), random);
  return { type: "read-pinyin", pinyin: word.pinyin, translation: word.translation, options, answer };
}

function wordsOf(course: PinyinCourse, ids: readonly string[]): PinyinWord[] {
  return ids.flatMap((id) => course.words.filter((w) => w.id === id));
}

/** The pools of questions a group can ask, one generator per question. */
function groupPools(course: PinyinCourse, group: PinyinGroup, random: Random): (() => PinyinExercise)[][] {
  const words = wordsOf(course, group.words);
  const sandhi = words.filter((w): w is PinyinWord & { sandhi: NonNullable<PinyinWord["sandhi"]> } => w.sandhi !== undefined);
  const plain = words.filter((w) => w.sandhi === undefined);
  const allWords = course.words;
  return [
    group.tones.map((id) => () => hearTone(course, id, random)),
    group.contrasts.map((set) => () => hearSyllable(course, set, random)),
    sandhi.map((word) => () => hearSandhi(course, word, random)),
    plain.map((word) => () => readPinyin(course, word, allWords, random)),
  ].filter((pool) => pool.length > 0);
}

/**
 * The questions of one run through a group: always `PINYIN_PRACTICE_LENGTH`, taken in turn from each kind
 * the group has (tones, sounds told apart, tone changes, words to read), each pool shuffled and reused when
 * it runs out. Generated, not authored: the same seed gives the same run.
 */
export function buildPinyinExercises(course: PinyinCourse, groupId: string, seed: string): PinyinExercise[] {
  const group = course.groups.find((g) => g.id === groupId);
  if (!group) return [];
  const random = seededRandom(`${course.language}:pinyin:${seed}`);
  const pools = groupPools(course, group, random).map((pool) => shuffled(pool, random));
  if (pools.length === 0) return [];
  // Interleaved: one of each kind in turn, a kind dropping out once used up; all over again if still short.
  const longest = Math.max(...pools.map((pool) => pool.length));
  const order = Array.from({ length: longest }, (_, turn) => pools.flatMap((pool) => (turn < pool.length ? [pool[turn]!] : []))).flat();
  const questions = Array.from({ length: PINYIN_PRACTICE_LENGTH }, (_, i) => order[i % order.length]!());
  return shuffled(questions, random);
}

/** Every group of the course has a review card. */
export function isPinyinComplete(course: PinyinCourse, cards: readonly { groupId: string }[]): boolean {
  return course.groups.every((g) => cards.some((c) => c.groupId === g.id));
}

/** Questions per group in the « tu lis déjà ? » check. */
export const PINYIN_CHECK_PER_GROUP = 2;

/** The check: 2 questions of every group, mixed. Same seed, same check (the server rebuilds it to grade). */
export function buildPinyinCheck(course: PinyinCourse, seed: string): PinyinExercise[] {
  const random = seededRandom(`${course.language}:pinyin-check:${seed}`);
  const questions = course.groups.flatMap((group) => {
    const pools = groupPools(course, group, random);
    return shuffled(pools.flat(), random)
      .slice(0, PINYIN_CHECK_PER_GROUP)
      .map((make) => make());
  });
  return shuffled(questions, random);
}

/** Every clip a course needs: its syllables (with the carrier read) and its words. */
export function pinyinClips(course: PinyinCourse): { clip: string; text: string; forcedTone: { base: string; tone: number } | null }[] {
  return [
    ...course.syllables.map((s) => ({ clip: s.id, text: s.carrier, forcedTone: splitSyllable(s.id) })),
    ...course.words.map((w) => ({ clip: `w-${w.id}`, text: w.hanzi, forcedTone: null })),
  ];
}
