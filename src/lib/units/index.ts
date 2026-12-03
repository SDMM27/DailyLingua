import type { Language } from "@/lib/schemas/common";
import { unitSchema, type Unit } from "@/lib/schemas/unit";
import { itA101Saluer } from "./it/01-saluer";
import { ruA101Saluer } from "./ru/01-saluer";

/**
 * The beginner path units: the situation units ported from the rewrite (Russian ones come after the alphabet). Each source is validated at load; an invalid one throws with
 * its id, so a broken unit fails the build rather than a learner's session.
 */
const SOURCES = [itA101Saluer, ruA101Saluer];

const UNITS: readonly Unit[] = SOURCES.map((source) => {
  const parsed = unitSchema.safeParse(source);
  if (!parsed.success) throw new Error(`Invalid unit ${source.id}: ${parsed.error.message}`);
  return parsed.data;
});

export function getUnit(id: string): Unit | undefined {
  return UNITS.find((unit) => unit.id === id);
}

/**
 * The number shown to the learner: the unit's place among the published units of its language (the
 * stored `order` counts units of the rewrite that are not ported, such as the Russian writing ones).
 */
export function unitNumber(unit: Pick<Unit, "id" | "language">): number {
  return unitsFor(unit.language).findIndex((u) => u.id === unit.id) + 1;
}

/** The published units of a language, by `order`. */
export function unitsFor(language: Language): Unit[] {
  return UNITS.filter((unit) => unit.language === language && unit.status === "published").sort((a, b) => a.order - b.order);
}
