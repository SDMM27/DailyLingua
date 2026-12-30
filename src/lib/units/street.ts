import { unitFinished } from "@/lib/domain/units";
import type { CefrLevel, Language } from "@/lib/schemas/common";
import type { Unit, UnitProgress } from "@/lib/schemas/unit";
import { unitsFor } from ".";

/** One building of the path's street: `now` is the unit to work on, any other can be opened too. */
export interface StreetStop {
  unit: Unit;
  number: number;
  state: "done" | "now" | "later";
}

/** The units of a language in order. A learner above A1 has no unit « now »: the street is there to go back to. */
export function streetStops(goal: { language: Language; level: CefrLevel }, progress: readonly UnitProgress[]): StreetStop[] {
  const units = unitsFor(goal.language);
  const done = units.map((unit) => unitFinished(unit, progress.find((p) => p.unitId === unit.id) ?? null));
  const next = goal.level === "A1" ? done.indexOf(false) : -1;
  return units.map((unit, i) => ({ unit, number: i + 1, state: done[i] ? "done" : i === next ? "now" : "later" }));
}

/** What the finished units taught (« Je peux… »), the latest first, then what the current unit will. */
export function abilities(stops: readonly StreetStop[]): { mastered: string[]; upcoming: string[] } {
  const texts = (state: StreetStop["state"]) =>
    stops.filter((s) => s.state === state && s.unit.kind === "situation").flatMap((s) => s.unit.canDo.map((entry) => entry.text.fr));
  return { mastered: texts("done").reverse(), upcoming: texts("now") };
}
