import type { Language } from "@/lib/schemas/common";
import { unitSchema, type Unit } from "@/lib/schemas/unit";
import { itA101Saluer } from "./it/01-saluer";
import { itA102Cafe } from "./it/02-cafe";
import { itA103NombresPrix } from "./it/03-nombres-prix";
import { itA104Famille } from "./it/04-famille";
import { itA105OuEst } from "./it/05-ou-est";
import { itA106Journee } from "./it/06-journee";
import { itA107Courses } from "./it/07-courses";
import { itA108Gouts } from "./it/08-gouts";
import { itA109ChezMoi } from "./it/09-chez-moi";
import { itA110WeekEnd } from "./it/10-week-end";
import { ruA101Saluer } from "./ru/01-saluer";
import { ruA102Cafe } from "./ru/02-cafe";
import { ruA103NombresPrix } from "./ru/03-nombres-prix";
import { ruA104Famille } from "./ru/04-famille";
import { ruA105OuEst } from "./ru/05-ou-est";
import { ruA106Journee } from "./ru/06-journee";
import { ruA107Courses } from "./ru/07-courses";
import { ruA108Gouts } from "./ru/08-gouts";
import { ruA109ChezMoi } from "./ru/09-chez-moi";
import { ruA110WeekEnd } from "./ru/10-week-end";

/**
 * The beginner path units: the situation units ported from the rewrite (Russian ones come after the alphabet). Each source is validated at load; an invalid one throws with
 * its id, so a broken unit fails the build rather than a learner's session.
 */
const SOURCES = [
  itA101Saluer,
  itA102Cafe,
  itA103NombresPrix,
  itA104Famille,
  itA105OuEst,
  itA106Journee,
  itA107Courses,
  itA108Gouts,
  itA109ChezMoi,
  itA110WeekEnd,
  ruA101Saluer,
  ruA102Cafe,
  ruA103NombresPrix,
  ruA104Famille,
  ruA105OuEst,
  ruA106Journee,
  ruA107Courses,
  ruA108Gouts,
  ruA109ChezMoi,
  ruA110WeekEnd,
];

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
