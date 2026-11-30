import type { Unit } from "@dailylingua/schemas";
import { getUnitProgress } from "@dailylingua/data";
import { getRequestClient } from "@/lib/session";
import type { UnitProgressView } from "./progress";
import { visibleUnitsFor } from "./visibility";

/**
 * The first visible unit the learner has not passed, in path order, with its progress; null when there is none.
 * The progress of the whole language is read in one query (one round trip, however far the learner is on the path).
 */
export async function nextUnitToDo(userId: string, language: string): Promise<{ unit: Unit; progress: UnitProgressView | null } | null> {
  const rows = await getUnitProgress(await getRequestClient(), userId, language);
  const byUnit = new Map(rows.map((row) => [row.unitId, row]));
  for (const unit of visibleUnitsFor(language)) {
    const row = byUnit.get(unit.id);
    if (row?.passedAt == null) {
      return { unit, progress: row ? { steps: row.steps, bestScore: row.bestScore, testAttempts: row.testAttempts, passedAt: row.passedAt } : null };
    }
  }
  return null;
}
