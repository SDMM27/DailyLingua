import {
  ALPHABET_PRACTICE_MAX,
  type Alphabet,
  type AlphabetCard,
  type AlphabetExercise,
  type AlphabetGroup,
  type AlphabetLetter,
  type AlphabetScript,
  type AlphabetWord,
} from "@/lib/schemas/alphabet";
import type { GrammarPracticeOutcome } from "./grammar";
import { readingContext, scriptRules, type WordToken } from "./alphabet-scripts";
import { stripStress } from "./stress";

/** The name of a script with its article, as in « Apprendre à lire le cyrillique ». */
export const ALPHABET_SCRIPT_NAMES: Record<AlphabetScript, string> = {
  cyrillic: "le cyrillique",
  hangul: "le hangeul",
  greek: "le grec",
  kana: "les kana",
  arabic: "l’alphabet arabe",
};

/** Every question offers this many options, the right one included. */
const OPTION_COUNT = 4;
/** Questions asked about the reading words of a group, written and heard. */
const READ_WORD_QUESTIONS = 3;
const LISTEN_WORD_QUESTIONS = 2;

function normalizeWord(word: string): string {
  return stripStress(word.normalize("NFC")).toLowerCase();
}

/**
 * A word taken apart into the tokens its script teaches (`alphabet-scripts.ts`): Cyrillic, stress
 * dropped and lowercased; hangul, the syllable blocks decomposed into jamo, each with its
 * position; Greek, without accents; kana, one per code point; Arabic, without tatweel and with
 * the shadda right after its letter. Anything that is not a letter is kept as is.
 */
export function wordLetters(alphabet: Alphabet, word: string): WordToken[] {
  return scriptRules(alphabet.script).tokenize(word);
}

/** Letter-by-letter reading of a word, in context (`alphabet-scripts.ts`); anything but a letter is kept. */
export function transliterate(alphabet: Alphabet, word: string): string {
  const context = readingContext(alphabet, word);
  return context.tokens.map((_, index) => context.readAt(index)).join("");
}

/** Scripts whose sentences can be shown as a pronunciation (every letter is in the alphabet). */
const PRONOUNCED_SCRIPTS = new Set<AlphabetScript>(["cyrillic", "hangul"]);
const STRESS = "́";
const LETTER_RUN = /[\p{L}\p{M}]+/gu;

/**
 * Russian « akanie », the one reduction a beginner must hear: an unstressed о reads « a »
 * (молоко́ « malako »). Only when the stress is known (marked, ё, or a single vowel).
 */
function reduceRussian(word: string): string {
  const chars = [...word.normalize("NFC")];
  const vowels = chars.flatMap((c, i) => ("аеёиоуыэюя".includes(c.toLowerCase()) ? [i] : []));
  const stressed = chars.findIndex((c, i) => chars[i + 1] === STRESS || c.toLowerCase() === "ё");
  if (stressed < 0 && vowels.length !== 1) return word;
  return chars
    .map((c, i) => (i !== stressed && vowels.length > 1 && (c === "о" || c === "О") ? (c === "о" ? "а" : "А") : c))
    .join("");
}

/**
 * How a sentence sounds, in the Latin reading a French speaker can say (« Privét ! Ia Maksim »),
 * word by word, capitals kept; null when the script is not one we transcribe or a letter is
 * unknown (a kanji, a Latin word...).
 */
export function pronounce(alphabet: Alphabet, text: string): string | null {
  if (!PRONOUNCED_SCRIPTS.has(alphabet.script)) return null;
  const known = new Set(alphabet.letters.map((l) => l.lower));
  let unknown = false;
  const result = text.normalize("NFC").replace(LETTER_RUN, (word) => {
    const spoken = alphabet.language === "ru" ? reduceRussian(word) : word;
    if (wordLetters(alphabet, spoken).some((t) => /\p{L}/u.test(t.char) && !known.has(t.char))) unknown = true;
    const reading = transliterate(alphabet, spoken);
    const first = [...word][0];
    return first !== first.toLowerCase() ? reading.charAt(0).toUpperCase() + reading.slice(1) : reading;
  });
  return unknown ? null : result;
}

/** A seeded pseudo-random generator in [0, 1) (mulberry32 over an FNV-1a hash of the seed). */
export function seededRandom(seed: string): () => number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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

/**
 * Four options in random order, the right one among them. Distractors come from `preferred`,
 * then `fallback`, in order, each distinct (by `key`) from the answer and from each other.
 */
function withOptions(
  answer: string,
  preferred: readonly string[],
  fallback: readonly string[],
  random: Random,
  key: (value: string) => string = (value) => value,
): { options: string[]; answer: number } {
  const taken = new Set([key(answer)]);
  const distractors: string[] = [];
  for (const candidate of [...preferred, ...fallback]) {
    if (distractors.length === OPTION_COUNT - 1) break;
    if (taken.has(key(candidate))) continue;
    taken.add(key(candidate));
    distractors.push(candidate);
  }
  const options = shuffled([answer, ...distractors], random);
  return { options, answer: options.indexOf(answer) };
}

/** Letters taught up to and including the group, and the letters of the group itself. */
function groupLetters(alphabet: Alphabet, groupIndex: number): { learned: AlphabetLetter[]; own: AlphabetLetter[] } {
  const byLower = new Map(alphabet.letters.map((l) => [l.lower, l]));
  const lettersOf = (group: AlphabetGroup) =>
    group.letters.flatMap((char) => {
      const letter = byLower.get(char);
      return letter ? [letter] : [];
    });
  return {
    learned: alphabet.groups.slice(0, groupIndex + 1).flatMap(lettersOf),
    own: lettersOf(alphabet.groups[groupIndex]),
  };
}

/**
 * The label of a letter as an answer: its `display` when it has one (a haraka on a tatweel), else
 * both cases, "Р р"; a letter without case, once ("ㄱ").
 */
export function letterLabel(letter: Pick<AlphabetLetter, "upper" | "lower" | "display">): string {
  if (letter.display) return letter.display;
  return letter.upper === letter.lower ? letter.lower : `${letter.upper} ${letter.lower}`;
}

function letterToLatin(letter: AlphabetLetter, learned: AlphabetLetter[], all: AlphabetLetter[], random: Random): AlphabetExercise {
  // A false friend is mistaken for the Latin letter it looks like: offer that one first.
  const lookalike = letter.kind === "false-friend" && letter.lookalike ? [letter.lookalike] : [];
  const { options, answer } = withOptions(
    letter.latin,
    [...lookalike, ...shuffled(learned, random).map((l) => l.latin)],
    shuffled(all, random).map((l) => l.latin),
    random,
  );
  return {
    type: "letter-to-latin",
    upper: letter.upper,
    lower: letter.lower,
    ...(letter.display ? { display: letter.display } : {}),
    options,
    answer,
  };
}

function latinToLetter(letter: AlphabetLetter, learned: AlphabetLetter[], all: AlphabetLetter[], random: Random): AlphabetExercise {
  // Wrong answers: never a sign (it is not asked this way) nor a letter that reads the same
  // (hiragana あ and katakana ア), and from the same series when the letter has one.
  const eligible = (l: AlphabetLetter) => l.kind !== "sign" && l.latin !== letter.latin && l.series === letter.series;
  // Letters that look like the Latin letter shown are the natural wrong answers.
  const lookingAlike = learned.filter((l) => eligible(l) && l.lookalike === letter.latin);
  const { options, answer } = withOptions(
    letterLabel(letter),
    [...lookingAlike, ...shuffled(learned.filter(eligible), random)].map(letterLabel),
    shuffled(all.filter(eligible), random).map(letterLabel),
    random,
  );
  return { type: "latin-to-letter", latin: letter.latin, soundFr: letter.soundFr, options, answer };
}

/**
 * Wrong readings of a word, one letter read as another: `preferred` reads a false friend as the
 * Latin letter it looks like, `others` reads a letter as some other learned letter.
 */
function misreadings(
  alphabet: Alphabet,
  word: string,
  learned: AlphabetLetter[],
  random: Random,
): { preferred: string[]; others: string[] } {
  const rules = scriptRules(alphabet.script);
  const context = readingContext(alphabet, word);
  const tokens = context.tokens.map((token, index) => ({ letter: context.letterAt(index), reading: context.readAt(index) }));
  const replaced = (index: number, reading: string) => tokens.map((t, i) => (i === index ? reading : t.reading)).join("");
  const preferred: string[] = [];
  const others: string[] = [];
  tokens.forEach((token, index) => {
    if (!token.letter) return;
    if (token.letter.kind === "false-friend" && token.letter.lookalike) preferred.push(replaced(index, token.letter.lookalike));
    // A letter is only mistaken for a letter of its own class (hangul vowel / consonant, kana series...).
    const letterClass = rules.letterClass(token.letter);
    const candidates = learned.filter((l) => rules.letterClass(l) === letterClass);
    for (const other of shuffled(candidates, random).slice(0, 3)) {
      others.push(replaced(index, rules.read(context, index, other)));
    }
  });
  return { preferred, others };
}

function readWord(
  alphabet: Alphabet,
  group: AlphabetGroup,
  { word, translation }: AlphabetWord,
  learned: AlphabetLetter[],
  random: Random,
): AlphabetExercise {
  const correct = transliterate(alphabet, word);
  const { preferred, others } = misreadings(alphabet, word, learned, random);
  const otherWords = group.words.map((w) => transliterate(alphabet, w.word));
  const { options, answer } = withOptions(
    correct,
    [...shuffled(preferred, random), ...shuffled([...others, ...otherWords], random)],
    // Any one-letter misreading, when the word is too short for the above to give three.
    alphabet.letters.flatMap((l) => misreadings(alphabet, word, [l], () => 0).others),
    random,
  );
  return { type: "read-word", word, translation, options, answer };
}

function listenWord(
  { word, translation }: AlphabetWord,
  learnedWords: string[],
  otherWords: string[],
  random: Random,
): Extract<AlphabetExercise, { type: "listen-word" }> {
  const length = normalizeWord(word).length;
  // Words of a similar length are the plausible wrong answers.
  const byLength = (words: string[]) =>
    shuffled(words, random).sort((a, b) => Math.abs(normalizeWord(a).length - length) - Math.abs(normalizeWord(b).length - length));
  const { options, answer } = withOptions(word, byLength(learnedWords), byLength(otherWords), random, normalizeWord);
  return { type: "listen-word", word, translation, options, answer };
}

/**
 * The questions of one run through a group: every letter once (asked in turn from the letter and
 * from its Latin reading), 3 words to read and 2 to listen to, in an order fixed by the seed.
 * Generated, not authored: the same seed always gives the same run.
 */
export function buildAlphabetExercises(alphabet: Alphabet, groupId: string, seed: string): AlphabetExercise[] {
  const groupIndex = alphabet.groups.findIndex((g) => g.id === groupId);
  if (groupIndex < 0) return [];
  const group = alphabet.groups[groupIndex];
  const random = seededRandom(`${alphabet.language}:${seed}`);
  const { learned, own } = groupLetters(alphabet, groupIndex);

  // A sign (a haraka, a small kana) is never asked from its Latin reading: it cannot be written alone.
  const letterQuestions = own.map((letter, index) =>
    index % 2 === 0 || letter.kind === "sign"
      ? letterToLatin(letter, learned, alphabet.letters, random)
      : latinToLetter(letter, learned, alphabet.letters, random),
  );

  const words = shuffled(group.words, random);
  const toRead = words.slice(0, READ_WORD_QUESTIONS);
  // Listening goes to the words not already read, as long as there are enough of them.
  const toHear = [...words.slice(READ_WORD_QUESTIONS), ...words].slice(0, LISTEN_WORD_QUESTIONS);
  // Written candidates: the words taught so far, then (if too few) the example of every letter.
  const learnedWords = alphabet.groups.slice(0, groupIndex + 1).flatMap((g) => g.words.map((w) => w.word));
  const otherWords = alphabet.letters.map((l) => l.example.word);

  const wordQuestions = [
    ...toRead.map((w) => readWord(alphabet, group, w, learned, random)),
    ...toHear.map((w) => listenWord(w, learnedWords, otherWords, random)),
  ];
  return shuffled([...letterQuestions, ...wordQuestions], random).slice(0, ALPHABET_PRACTICE_MAX);
}

/** Every group of the alphabet has a review card. */
export function isAlphabetComplete(alphabet: Alphabet, cards: readonly Pick<AlphabetCard, "groupId">[]): boolean {
  return alphabet.groups.every((g) => cards.some((c) => c.groupId === g.id));
}

/** Words read per group in the reading check, and the share of right answers that passes it. */
export const ALPHABET_CHECK_WORDS_PER_GROUP = 2;
export const ALPHABET_CHECK_PASS = 0.9;

/**
 * The reading check: for every group, 2 of its words to read, all questions mixed. Every letter of
 * the alphabet may appear in a wrong answer (the learner is supposed to know them all). With
 * `listening` (the device has a voice), the second word of each group is read then matched to
 * what it sounds like, among other words heard: reading without any transcription. Same seed and
 * mode, same check: the server rebuilds it to grade the answers.
 */
export function buildAlphabetCheck(alphabet: Alphabet, seed: string, { listening = false } = {}): AlphabetExercise[] {
  const random = seededRandom(`${alphabet.language}:${seed}`);
  const allWords = alphabet.groups.flatMap((g) => g.words.map((w) => w.word));
  const examples = alphabet.letters.map((l) => l.example.word);
  const questions = alphabet.groups.flatMap((group) =>
    shuffled(group.words, random)
      .slice(0, ALPHABET_CHECK_WORDS_PER_GROUP)
      .map((w, i): AlphabetExercise => {
        if (!listening || i !== 1) return readWord(alphabet, group, w, alphabet.letters, random);
        const { options, answer } = listenWord(w, allWords, examples, random);
        return { type: "hear-word", word: w.word, translation: w.translation, options, answer };
      }),
  );
  return shuffled(questions, random);
}

/** Result of a reading check; `choices` are the option indexes picked, null for « Je ne sais pas ». */
export function gradeAlphabetCheck(
  exercises: readonly { answer: number }[],
  choices: readonly (number | null)[],
): { correct: number; total: number; passed: boolean } {
  const total = exercises.length;
  const correct = exercises.filter((e, i) => choices[i] === e.answer).length;
  return { correct, total, passed: choices.length === total && total > 0 && correct / total >= ALPHABET_CHECK_PASS };
}

/** What the server answers once a reading check is graded. */
export interface AlphabetCheckResult {
  correct: number;
  total: number;
  passed: boolean;
  /** Groups newly marked as known (0 when failed, or when they all had a card already). */
  marked: number;
}

/** What the server answers once a run is recorded (or not). */
export interface AlphabetPracticeResult {
  outcome: GrammarPracticeOutcome;
  /** The card after the run; null when the learner has none (not passed). */
  card: AlphabetCard | null;
}
