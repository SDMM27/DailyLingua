import { languageInfo, type Language } from "./languages";

export interface TextPart {
  text: string;
  /** Set on words: the sentence the word is in, to translate it in context. */
  sentence?: string;
}

/** Longest sentence sent with a word; a longer one is cut around the word. */
export const MAX_SENTENCE = 400;

const HYPHEN = /^[-‐‑]$/u;

/** The sentence around [start, end[, cut near the word when it is too long. */
function sentenceAround(text: string, from: number, to: number, start: number, end: number): string {
  if (to - from > MAX_SENTENCE) {
    const margin = Math.max(0, Math.floor((MAX_SENTENCE - (end - start)) / 2));
    from = Math.max(from, start - margin);
    to = Math.min(to, end + margin);
  }
  return text.slice(from, to).trim();
}

/**
 * Cuts a text into words, which can be looked up, and what stands between them; joined, the parts
 * give the text back. `Intl.Segmenter` also cuts Chinese and Japanese. Parts joined by a hyphen
 * ("что-либо") are one word; numbers are not words.
 */
export function splitWords(language: Language, text: string): TextPart[] {
  const words = [...new Intl.Segmenter(language, { granularity: "word" }).segment(text)];
  const sentences = [...new Intl.Segmenter(language, { granularity: "sentence" }).segment(text)];
  const joinsHyphens = !languageInfo(language).unspaced;
  const parts: TextPart[] = [];
  let sentence = 0;
  for (let i = 0; i < words.length; i++) {
    const start = words[i].index;
    let value = words[i].segment;
    if (!words[i].isWordLike || !/\p{L}/u.test(value)) {
      const last = parts.at(-1);
      if (last && last.sentence === undefined) last.text += value;
      else parts.push({ text: value });
      continue;
    }
    while (joinsHyphens && HYPHEN.test(words[i + 1]?.segment ?? "") && words[i + 2]?.isWordLike) {
      value += words[i + 1].segment + words[i + 2].segment;
      i += 2;
    }
    while (sentences[sentence + 1] && sentences[sentence + 1].index <= start) sentence++;
    const from = sentences[sentence].index;
    const to = from + sentences[sentence].segment.length;
    parts.push({ text: value, sentence: sentenceAround(text, from, to, start, start + value.length) });
  }
  return parts;
}
