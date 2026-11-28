import type { Alphabet, AlphabetLetter } from "@dailylingua/schemas";

/** Letters a practice covers. */
export const PRACTICE_SIZE = 5;
/** Readings offered for each letter: the right one and two others. */
export const PRACTICE_OPTIONS = 3;

/**
 * The lower-case letters the learner has seen: a script card whose ref is the letter (written by the practice), or a
 * letter-group id (cards migrated from the old app, one per group of letters), which counts for every letter of the group.
 */
export function seenLetters(alphabet: Alphabet, scriptRefs: readonly string[]): Set<string> {
  const refs = new Set(scriptRefs);
  const seen = new Set<string>();
  for (const group of alphabet.groups) if (refs.has(group.id)) for (const letter of group.letters) seen.add(letter);
  for (const letter of alphabet.letters) if (refs.has(letter.lower)) seen.add(letter.lower);
  return seen;
}

/** What the letter is shown as on its own (a letter that cannot be written alone has a `display`). */
export const letterShown = (letter: Pick<AlphabetLetter, "upper" | "display">): string => letter.display ?? letter.upper;

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/** Letters a practice picks: the unseen ones first (alphabet order), then seen ones; `random` shuffles the seen ones. */
export function pickPracticeLetters(alphabet: Alphabet, seen: ReadonlySet<string>, random: () => number = Math.random, size = PRACTICE_SIZE): AlphabetLetter[] {
  const unseen = alphabet.letters.filter((letter) => !seen.has(letter.lower));
  const known = alphabet.letters.filter((letter) => seen.has(letter.lower));
  return [...unseen.slice(0, size), ...shuffle(known, random)].slice(0, size);
}

export interface PracticeQuestion {
  /** The lower-case letter: what is recorded as seen. */
  key: string;
  shown: string;
  options: string[];
  answer: number;
}

/** One question per letter: its Latin reading among `PRACTICE_OPTIONS` distinct readings. */
export function buildPractice(alphabet: Alphabet, letters: readonly AlphabetLetter[], random: () => number = Math.random): PracticeQuestion[] {
  return letters.map((letter) => {
    const others = [...new Set(alphabet.letters.map((other) => other.latin).filter((latin) => latin !== letter.latin))];
    const wrong: string[] = [];
    while (wrong.length < PRACTICE_OPTIONS - 1 && others.length > 0) wrong.push(others.splice(Math.floor(random() * others.length), 1)[0]!);
    const answer = Math.floor(random() * (wrong.length + 1));
    const options = [...wrong];
    options.splice(answer, 0, letter.latin);
    return { key: letter.lower, shown: letterShown(letter), options, answer };
  });
}
