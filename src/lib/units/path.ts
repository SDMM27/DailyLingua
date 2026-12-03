import { unitFinished, unitStarted } from "@/lib/domain/units";
import type { CefrLevel, Language } from "@/lib/schemas/common";
import type { Unit, UnitProgress } from "@/lib/schemas/unit";
import { unitsFor } from ".";

/**
 * The next unit of the beginner path for a language, or null when the language is not on the path:
 * a language is on it while its level is A1 and one of its units is unfinished. Then its unit is
 * the day's mission for that language, instead of an authentic content.
 */
export function nextPathUnit(
  goal: { language: Language; level: CefrLevel },
  progress: readonly UnitProgress[],
): { unit: Unit; started: boolean } | null {
  if (goal.level !== "A1") return null;
  const of = (unit: Unit) => progress.find((p) => p.unitId === unit.id) ?? null;
  const unit = unitsFor(goal.language).find((u) => !unitFinished(u, of(u)));
  return unit ? { unit, started: unitStarted(unit, of(unit)) } : null;
}

export function onPath(goal: { language: Language; level: CefrLevel }, progress: readonly UnitProgress[]): boolean {
  return nextPathUnit(goal, progress) !== null;
}
