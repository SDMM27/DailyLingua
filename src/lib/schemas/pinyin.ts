import { z } from "zod";
import { alphabetGroupIdSchema } from "./alphabet";
import { dateKeySchema, languageSchema } from "./common";

/**
 * Pinyin and tones (`docs/plans/parcours-complet.md` §3.1): the entry module of a tonal language written
 * with a romanisation. Unlike an alphabet, the letters are already Latin: what is taught is hearing and
 * reading sounds and tones, so every exercise starts from a recorded clip. A group practised successfully
 * becomes a card in `alphabet_cards` (group ids follow the alphabet convention `<lang>-alphabet-<n>`).
 */

/** Questions of one run through a group (always this many, whatever the seed). */
export const PINYIN_PRACTICE_LENGTH = 12;

const text = (max: number) => z.string().trim().min(1).max(max);

/** A syllable in numbered pinyin, `v` for ü and 5 for the neutral tone: "zhong1", "lv4", "ma5". */
export const PINYIN_SYLLABLE_ID = /^[a-z]+[1-5]$/;
export const pinyinSyllableIdSchema = z.string().regex(PINYIN_SYLLABLE_ID, "Expected numbered pinyin like zhong1");

/** A syllable taught alone, read from a carrier character with its tone forced (`scripts/pinyin-audio.mts`). */
export const pinyinSyllableSchema = z.strictObject({
  id: pinyinSyllableIdSchema,
  /** A character that reads this way; any polyphone is fine, the tone is forced at synthesis. */
  carrier: z.string().regex(/^\p{Script=Han}$/u),
});
export type PinyinSyllable = z.infer<typeof pinyinSyllableSchema>;

/** A word read naturally (tone changes included); its clip is `w-<id>`. */
export const pinyinWordSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]{2,30}$/),
  hanzi: z.string().regex(/^\p{Script=Han}+$/u),
  /** As written, tone marks on every syllable, syllables separated by spaces: "nǐ hǎo", "bú shì". */
  pinyin: text(40),
  /** French. */
  translation: text(60),
  /**
   * For a tone change: the syllable (0-based) asked about and the tone heard there, when it differs from the
   * written one ("nǐ hǎo" is said "ní hǎo": `{ index: 0, tone: 2 }`). For 不 and 一 the written form already
   * shows the change; the entry still says which syllable to ask about.
   */
  sandhi: z.strictObject({ index: z.number().int().min(0), tone: z.number().int().min(1).max(5) }).optional(),
});
export type PinyinWord = z.infer<typeof pinyinWordSchema>;

/** One sound explained on the group's sheet. */
export const pinyinNoteSchema = z.strictObject({
  /** The spelling: "zh", "ü", "3e ton". */
  sound: text(30),
  /** French, how to say it, compared with French sounds. */
  fr: text(220),
  /** Syllable ids to play next to the explanation. */
  examples: z.array(pinyinSyllableIdSchema).max(4),
});
export type PinyinNote = z.infer<typeof pinyinNoteSchema>;

export const pinyinGroupSchema = z.strictObject({
  id: alphabetGroupIdSchema,
  /** French, short. */
  title: text(80),
  /** French, one line shown in the list. */
  summary: text(160),
  notes: z.array(pinyinNoteSchema).min(1).max(10),
  /** Syllables asked in « écoute → choisis le ton ». */
  tones: z.array(pinyinSyllableIdSchema).max(16),
  /** Sets of syllables told apart by ear, same tone, 2 to 4 each (« zhong1, chong1, zong1 »). */
  contrasts: z.array(z.array(pinyinSyllableIdSchema).min(2).max(4)).max(10),
  /** Ids of the words read in « lis le pinyin » or asked about their tone change. */
  words: z.array(z.string()).max(12),
  /** French. */
  tip: text(300).optional(),
});
export type PinyinGroup = z.infer<typeof pinyinGroupSchema>;

export const pinyinCourseSchema = z.strictObject({
  language: languageSchema,
  /** Voice of every clip (an Azure neural voice cleared in `scripts/pinyin-audio.mts`). */
  voice: text(60),
  /** Date of the last change (`YYYY-MM-DD`). */
  version: dateKeySchema,
  syllables: z.array(pinyinSyllableSchema).min(1),
  words: z.array(pinyinWordSchema).min(1),
  /** In teaching order. */
  groups: z.array(pinyinGroupSchema).min(1),
  /** Two independent AI reviews and an arbiter (never a human date: see `reviewedOn`). */
  aiReview: z.strictObject({ reviewedOn: dateKeySchema, passes: z.number().int().min(2), arbiter: text(40) }).nullable(),
  /** Day a native speaker approved the course; null = draft, hidden in production. */
  reviewedOn: dateKeySchema.nullable(),
});
export type PinyinCourse = z.infer<typeof pinyinCourseSchema>;

/**
 * A generated question. `audio` paths are public (`/pinyin-audio/...`). In « read-pinyin » the options are
 * clips (heard, never shown: they would give the answer away), in the others they are pinyin spellings.
 */
export type PinyinExercise =
  | { type: "hear-tone"; audio: string; /** The syllable or word, the asked syllable left toneless. */ shown: string; options: string[]; answer: number }
  | { type: "hear-syllable"; audio: string; options: string[]; answer: number }
  | { type: "hear-sandhi"; audio: string; hanzi: string; written: string; /** The syllable asked about, as written. */ syllable: string; options: string[]; answer: number }
  | { type: "read-pinyin"; pinyin: string; translation: string; options: string[]; answer: number };
