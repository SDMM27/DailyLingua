import type { AlphabetDraftPolicy } from "@/lib/alphabets/policy";
import type { Language } from "@/lib/schemas/common";
import { pinyinCourseSchema, type PinyinCourse, type PinyinGroup } from "@/lib/schemas/pinyin";
import { zhPinyin } from "./zh";
import { ZH_LEXICON } from "./zh-lexicon";

/**
 * Pinyin-and-tones courses by language (`docs/plans/parcours-complet.md` §3.1), validated at load: an invalid
 * course fails the build. Server side only: a page passes one group to the client.
 */
export const PINYIN_COURSES: Partial<Record<Language, PinyinCourse>> = Object.fromEntries(
  [zhPinyin].map((source) => {
    const parsed = pinyinCourseSchema.safeParse(source);
    if (!parsed.success) throw new Error(`Invalid pinyin course ${source.language}: ${parsed.error.message}`);
    return [parsed.data.language, parsed.data];
  }),
);

export function pinyinLanguages(): Language[] {
  return Object.keys(PINYIN_COURSES) as Language[];
}

/**
 * The course of a language if the learner may see it. Same rule as the alphabets (`ALPHABET_DRAFTS`): a course
 * no native speaker approved (`reviewedOn === null`) is hidden in production, shown elsewhere.
 */
export function visiblePinyinCourse(language: Language, policy: AlphabetDraftPolicy): PinyinCourse | undefined {
  const course = PINYIN_COURSES[language];
  return course && (policy === "show" || course.reviewedOn !== null) ? course : undefined;
}

/** A visible group with its course, or undefined (unknown id, or a draft hidden by the policy). */
export function findVisiblePinyinGroup(id: string, policy: AlphabetDraftPolicy): { course: PinyinCourse; group: PinyinGroup } | undefined {
  for (const language of pinyinLanguages()) {
    const course = visiblePinyinCourse(language, policy);
    const group = course?.groups.find((g) => g.id === id);
    if (course && group) return { course, group };
  }
  return undefined;
}

/** Pinyin of the words used in the units of a language (`src/lib/domain/hanzi.ts`). */
export const PINYIN_LEXICONS: Partial<Record<Language, Readonly<Record<string, string>>>> = { zh: ZH_LEXICON };
