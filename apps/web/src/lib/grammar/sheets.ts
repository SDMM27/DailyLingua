import type { GrammarPoint } from "@dailylingua/schemas";

/** Levels the courses are authored for, in teaching order. A level with no visible sheet is offered as « indisponible ». */
export const GRAMMAR_LEVELS = ["A1", "A2", "B1"] as const;
export type GrammarLevel = (typeof GRAMMAR_LEVELS)[number];

export function isGrammarLevel(value: unknown): value is GrammarLevel {
  return (GRAMMAR_LEVELS as readonly unknown[]).includes(value);
}

/** The first sheet the learner has not finished, in teaching order; undefined when every sheet is done. */
export function nextSheet(points: readonly GrammarPoint[], finished: ReadonlySet<string>): GrammarPoint | undefined {
  return points.find((point) => !finished.has(point.id));
}

/**
 * The level to show: the requested one if it has sheets, else the level of the next sheet to do, else the first level
 * that has sheets, else A1.
 */
export function chooseLevel(requested: string | undefined, points: readonly GrammarPoint[], finished: ReadonlySet<string>): GrammarLevel {
  const has = (level: GrammarLevel) => points.some((point) => point.level === level);
  if (isGrammarLevel(requested) && has(requested)) return requested;
  const next = nextSheet(points, finished);
  if (next && isGrammarLevel(next.level)) return next.level;
  return GRAMMAR_LEVELS.find(has) ?? "A1";
}

export interface SheetNode {
  id: string;
  number: number;
  title: string;
  summary: string;
  done: boolean;
}

/** The sheets of one level, numbered from 1 in teaching order. */
export function sheetNodes(points: readonly GrammarPoint[], level: string, finished: ReadonlySet<string>): SheetNode[] {
  return points
    .filter((point) => point.level === level)
    .map((point, index) => ({ id: point.id, number: index + 1, title: point.title, summary: point.summary, done: finished.has(point.id) }));
}

export const grammarHref = (level?: string) => (level ? `/grammar?level=${level}` : "/grammar");
export const sheetHref = (id: string) => `/grammar/${id}`;
