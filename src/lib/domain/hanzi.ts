import type { SituationUnit } from "@/lib/schemas/unit";

/**
 * Characters before writing (`docs/plans/parcours-complet.md` §3.2): the pinyin of any Chinese text shown to a
 * beginner, from a curated lexicon, and the rule that fades it out as the learner progresses. Pure: no React.
 */

const HAN = /\p{Script=Han}/u;
const PUNCTUATION: Record<string, string> = { "，": ",", "。": ".", "？": "?", "！": "!", "：": ":", "；": ";", "、": ",", "…": "…", "—": "—" };

/**
 * The pinyin of a Chinese text: cut at the longest lexicon entry, words separated by spaces, full-width
 * punctuation turned into Latin punctuation, a capital at the start of each sentence. Null when a character is
 * not in the lexicon (better no pinyin than a wrong one).
 */
export function pinyinOf(text: string, lexicon: Readonly<Record<string, string>>): string | null {
  const longest = Math.max(1, ...Object.keys(lexicon).map((key) => [...key].length));
  const chars = [...text.normalize("NFC")];
  const parts: string[] = [];
  let i = 0;
  while (i < chars.length) {
    const char = chars[i]!;
    if (!HAN.test(char)) {
      const mapped = PUNCTUATION[char];
      if (mapped !== undefined) {
        if (parts.length > 0) parts[parts.length - 1] += mapped;
        else parts.push(mapped);
      } else if (!/\s/.test(char)) {
        parts.push(char);
      }
      i++;
      continue;
    }
    let found: string | undefined;
    for (let size = Math.min(longest, chars.length - i); size > 0 && found === undefined; size--) {
      const reading = lexicon[chars.slice(i, i + size).join("")];
      if (reading !== undefined) {
        found = reading;
        i += size;
      }
    }
    if (found === undefined) return null;
    parts.push(found);
  }
  return parts
    .join(" ")
    .replace(/(^|[.?!]\s+)(\p{Ll})/gu, (_, before: string, letter: string) => before + letter.toUpperCase());
}

/** The characters of a text that the lexicon cannot read (for the authoring checks). */
export function unknownCharacters(text: string, lexicon: Readonly<Record<string, string>>): string[] {
  const known = new Set(Object.keys(lexicon).flatMap((key) => [...key]));
  return [...new Set([...text].filter((char) => HAN.test(char) && !known.has(char)))];
}

/** Units of the path in which the pinyin is shown without asking; after them, it is revealed on demand. */
export const PINYIN_SHOWN_UNITS = 3;

/** Whether a unit (numbered from 1 in its path) shows the pinyin of its Chinese text by default. */
export function pinyinShownByDefault(unitNumber: number): boolean {
  return unitNumber <= PINYIN_SHOWN_UNITS;
}

/**
 * Every piece of target-language text a unit shows on its own (dialogue, key phrases, conversation, glossed words,
 * options, tiles, match cards, prompts written in the language): the texts that get a pinyin line. Explanations
 * and notes are left out: they are French, and may quote a character on purpose (好 = 女 + 子).
 */
export function unitDisplayedTexts(unit: SituationUnit): string[] {
  const texts = [
    ...unit.dialogue.lines.map((line) => line.text),
    ...unit.dialogue.glosses.map((gloss) => gloss.form),
    ...unit.keyPhrases.map((phrase) => phrase.text),
    ...unit.conversation.turns.map((turn) => turn.text),
    ...unit.items.flatMap((item) => {
      switch (item.kind) {
        case "mcq":
        case "listen_mcq":
          return [...item.options.map((option) => option.text), ...(typeof item.prompt === "string" ? [item.prompt] : [])];
        case "order":
          return [...item.tokens, ...item.distractors];
        case "match":
          return item.pairs.map((pair) => pair.left);
        default:
          return [];
      }
    }),
  ];
  return [...new Set(texts)].filter((text) => HAN.test(text));
}

/** The pinyin of every displayed text of a unit that the lexicon can read, by text. */
export function unitPinyin(unit: SituationUnit, lexicon: Readonly<Record<string, string>>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const text of unitDisplayedTexts(unit)) {
    const reading = pinyinOf(text, lexicon);
    if (reading) result[text] = reading;
  }
  return result;
}
