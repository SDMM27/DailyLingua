import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { languageStyle } from "@/components/ui/language-style";
import { Card, Eyebrow, LanguageTag } from "@/components/ui/primitives";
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

function rowHref(row: PathRow): string {
  if (row.kind === "unit") return `/parcours/${row.language}/${row.unitId}`;
  return `${row.kind === "pinyin" ? "/pinyin" : "/alphabet"}?langue=${row.language}`;
}

/**
 * The beginner path inside the day's mission (one row per language on it). `primary`: the path is the
 * whole mission (no content language today), so its first row carries the page's main button.
 */
export function PathMission({ rows, primary }: { rows: PathRow[]; primary: boolean }) {
  return (
    <Card>
      <Eyebrow>{primary ? "Mission du jour" : "Parcours débutant"}</Eyebrow>
      <ul className="mt-3 space-y-5">
        {rows.map((row, index) => {
          const action = row.kind !== "unit" ? "Commencer" : row.started ? "Continuer le parcours" : "Commencer le parcours";
          const main = primary && index === 0;
          return (
            <li key={row.language} className="flex gap-4">
              <span className={`w-1 shrink-0 self-stretch rounded-full ${languageStyle(row.language).bg}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <LanguageTag language={row.language} />
                {row.kind === "unit" ? (
                  <>
                    <p className="mt-2 font-serif text-xl leading-snug font-semibold">
                      {row.bilan ? (
                        <span className={languageStyle(row.language).text}>{row.title}</span>
                      ) : (
                        <>
                          <span className={languageStyle(row.language).text}>Unité {row.order}</span> · {row.title}
                        </>
                      )}
                    </p>
                    <p className="mt-1 text-sm text-ink-soft">
                      {row.bilan
                        ? `Dix questions sur les unités 6 à 10, pour confirmer ton niveau A1. Environ ${row.minutes} minutes.`
                        : `Des dialogues de la vie courante, pas à pas. Environ ${row.minutes} minutes.`}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-2 font-serif text-xl leading-snug font-semibold">{row.label}</p>
                    <p className="mt-1 text-sm text-ink-soft">
                      {row.kind === "pinyin"
                        ? "Avant les dialogues, on apprend à entendre les sons et les tons du chinois."
                        : "Les unités du parcours sont écrites dans cet alphabet : on commence par là."}
                    </p>
                  </>
                )}
                <Link
                  href={rowHref(row)}
                  className={
                    main
                      ? "mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 text-[15px] font-semibold text-paper"
                      : "mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold hover:bg-surface-sunk"
                  }
                >
                  {action}
                  <ArrowRightIcon width={14} height={14} />
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
