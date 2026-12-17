/**
 * Daily music suggestion: one playlist per language and day, drawn from the verified catalogue in
 * the learner's styles. Pure and deterministic (seed `language:date`), so the page and a native app
 * agree on the song of the day.
 */
import type { DateKey, Language } from "@/lib/schemas/common";
import { MUSIC_STYLES, type MusicStyle, type MusicTrack } from "@/lib/schemas/music";
import { seededRandom } from "./alphabet";

/** Songs in a day's playlist; the first one is the « chanson du jour ». */
export const PLAYLIST_SIZE = 10;

export interface MusicOfTheDay {
  style: MusicStyle;
  tracks: MusicTrack[];
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The playlist of the day for a language. The style is drawn among the chosen styles the language
 * has songs for; when it has none of them (or nothing is chosen), among every style it has.
 * Null when the catalogue has no song in that language.
 */
export function musicOfTheDay(
  catalog: readonly MusicTrack[],
  language: Language,
  styles: readonly MusicStyle[],
  date: DateKey,
): MusicOfTheDay | null {
  const ofLanguage = catalog.filter((t) => t.language === language);
  if (ofLanguage.length === 0) return null;
  const available = MUSIC_STYLES.filter((s) => ofLanguage.some((t) => t.style === s));
  const chosen = available.filter((s) => styles.includes(s));
  const candidates = chosen.length > 0 ? chosen : available;
  const random = seededRandom(`${language}:${date}`);
  const style = candidates[Math.floor(random() * candidates.length)];
  const seen = new Set<string>();
  const unique = ofLanguage.filter((t) => t.style === style && !seen.has(t.videoId) && seen.add(t.videoId));
  return { style, tracks: shuffled(unique, random).slice(0, PLAYLIST_SIZE) };
}
