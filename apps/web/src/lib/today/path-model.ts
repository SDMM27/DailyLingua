import type { Unit } from "@dailylingua/schemas";
import { currentLessonNumber, unitStarted } from "@/lib/units/flow";
import type { UnitProgressView } from "@/lib/units/progress";

/** What the server knows of the path of today, as plain data for the client (the session stops come from the packet). */
export interface TodayPathModel {
  unitId: string;
  /** Title of the unit, in the language of the explanations. */
  unitTitle: string;
  unitHref: string;
  /** The unit is a bilan: it has no lessons, only the test. */
  bilan: { questions: number } | null;
  /** The three lessons with their status; empty for a bilan. */
  lessons: { number: number; status: "done" | "current" | "todo" }[];
  lessonMinutes: number;
  started: boolean;
  /** Number (1 to 3) of the lesson to do next. */
  currentLesson: number;
  /** The next units, greyed (at most two). */
  upcoming: { id: string; title: string }[];
  /** Missed sentences to redo, when the warm-up is due. */
  warmup: { count: number; unitTitle: string; href: string } | null;
}

export const UPCOMING_UNITS = 2;

export function buildTodayPath({ unit, progress, following, language, explanation, warmup }: {
  unit: Unit;
  progress: UnitProgressView | null;
  /** The visible units after this one, in path order. */
  following: readonly Unit[];
  language: string;
  explanation: "fr" | "en";
  warmup: { count: number; unit: Unit } | null;
}): TodayPathModel {
  const bilan = unit.kind === "assessment";
  const current = currentLessonNumber(unit, progress);
  return {
    unitId: unit.id,
    unitTitle: unit.title[explanation],
    unitHref: `/parcours/${language}/${unit.id}`,
    bilan: bilan ? { questions: unit.test.itemIds.length } : null,
    lessons: bilan ? [] : [1, 2, 3].map((number) => ({ number, status: number < current ? "done" : number === current ? "current" : "todo" })),
    lessonMinutes: Math.max(1, Math.round(unit.minutes / 3)),
    started: unitStarted(unit, progress),
    currentLesson: current,
    upcoming: following.slice(0, UPCOMING_UNITS).map((next) => ({ id: next.id, title: next.title[explanation] })),
    warmup: warmup ? { count: warmup.count, unitTitle: warmup.unit.title[explanation], href: `/parcours/${language}/${warmup.unit.id}` } : null,
  };
}
