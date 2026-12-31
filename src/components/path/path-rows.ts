import { readAlphabetDraftPolicy, visibleAlphabet } from "@/lib/alphabets/policy";
import { ALPHABET_SCRIPT_NAMES, isAlphabetComplete } from "@/lib/domain/alphabet";
import { isPinyinComplete } from "@/lib/domain/pinyin";
import { visiblePinyinCourse } from "@/lib/pinyin";
import type { DailyLinguaRepository } from "@/lib/data/repository";
import type { Preferences } from "@/lib/schemas/preferences";
import type { Language } from "@/lib/schemas/common";
import { unitNumber } from "@/lib/units";
import { nextPathUnit } from "@/lib/units/path";

/** What a language on the beginner path works on today: learning to read its script, then its next unit. */
export type PathRow =
  | { language: Language; kind: "alphabet" | "pinyin"; label: string }
  | { language: Language; kind: "unit"; unitId: string; order: number; title: string; minutes: number; started: boolean; bilan: boolean };

/**
 * The path rows of the day's goals (`goalsForDate`): one per language on the beginner path (A1 with an
 * unfinished unit). A script the learner cannot read yet comes first: the units are written in it; for a
 * language with a pinyin course, its pinyin and tones come first.
 */
export async function loadPathRows(repo: DailyLinguaRepository, goals: Preferences["goals"]): Promise<PathRow[]> {
  if (repo.isDemo || goals.every((g) => g.level !== "A1")) return [];
  const [progress, alphabetCards] = await Promise.all([repo.listUnitProgress(), repo.listAlphabetCards()]);
  const policy = readAlphabetDraftPolicy();
  return goals.flatMap((goal): PathRow[] => {
    const next = nextPathUnit(goal, progress);
    if (!next) return [];
    const alphabet = visibleAlphabet(goal.language, policy);
    if (alphabet && !isAlphabetComplete(alphabet, alphabetCards.filter((c) => c.language === goal.language))) {
      return [{ language: goal.language, kind: "alphabet", label: `Apprendre à lire ${ALPHABET_SCRIPT_NAMES[alphabet.script]}` }];
    }
    const pinyin = visiblePinyinCourse(goal.language, policy);
    if (pinyin && !isPinyinComplete(pinyin, alphabetCards.filter((c) => c.language === goal.language))) {
      return [{ language: goal.language, kind: "pinyin", label: "Apprendre le pinyin et les tons" }];
    }
    const { unit, started } = next;
    return [{ language: goal.language, kind: "unit", unitId: unit.id, order: unitNumber(unit), title: unit.title.fr, minutes: unit.minutes, started, bilan: unit.kind === "assessment" }];
  });
}

export function rowHref(row: PathRow): string {
  if (row.kind === "unit") return `/parcours/${row.language}/${row.unitId}`;
  return `${row.kind === "pinyin" ? "/pinyin" : "/alphabet"}?langue=${row.language}`;
}
