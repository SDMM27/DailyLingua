import { brotliDecompress } from "node:zlib";
import { promisify } from "node:util";
import { correctStress, stressKeys, type StressPositions } from "@/lib/domain/stress";
import type { Language } from "@/lib/schemas/common";

/**
 * Stress dictionaries (`data/<code>.json`, built by scripts/stress/build.mts). Server side only:
 * they must not reach a client bundle. It imports neither Next.js nor React, so the CLI scripts
 * can load it too.
 */
const DICTIONARIES: Partial<Record<Language, () => Promise<{ default: { data: string } }>>> = {
  ru: () => import("./data/ru.json"),
  uk: () => import("./data/uk.json"),
};

const decompress = promisify(brotliDecompress);

export function hasStressDictionary(language: Language): boolean {
  return DICTIONARIES[language] !== undefined;
}

/**
 * Stress of the given words. The dictionary is read through once and not kept: a mission looks up
 * a dozen words, several hundred thousand entries in memory would be wasted.
 *
 * One line per word, sorted: the number of characters shared with the previous word (one digit),
 * the rest of the word, then the positions of the vowels that can be stressed, separated by "|".
 */
export async function lookUpStress(language: Language, words: Iterable<string>): Promise<StressPositions> {
  const found = new Map<string, readonly number[]>();
  const load = DICTIONARIES[language];
  const wanted = new Set(words);
  if (!load || wanted.size === 0) return found;
  const text = (await decompress(Buffer.from((await load()).default.data, "base64"))).toString("utf8");
  let previous = "";
  for (const line of text.split("\n")) {
    const entry = /^(\d)(\D*)([\d|]+)$/.exec(line);
    if (!entry) continue;
    previous = previous.slice(0, Number(entry[1])) + entry[2];
    if (wanted.has(previous)) found.set(previous, entry[3].split("|").map(Number));
  }
  return found;
}

/**
 * The texts with their stress checked against the dictionary; unchanged for a language without
 * one. If the dictionary cannot be read the marks are removed, since nothing vouches for them.
 */
export async function checkStress(
  language: Language,
  texts: readonly string[],
  { lookUp = lookUpStress, log = () => {} }: { lookUp?: typeof lookUpStress; log?: (message: string) => void } = {},
): Promise<string[]> {
  if (!hasStressDictionary(language)) return [...texts];
  try {
    const positions = await lookUp(language, texts.flatMap(stressKeys));
    return texts.map((text) => correctStress(text, positions));
  } catch (error) {
    log(`generation: no stress dictionary for ${language}: ${error instanceof Error ? error.message : String(error)}`);
    return texts.map((text) => correctStress(text, new Map()));
  }
}
