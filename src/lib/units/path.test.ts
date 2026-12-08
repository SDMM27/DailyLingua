import { describe, expect, it } from "vitest";
import { flatSteps } from "@/lib/domain/units";
import { getUnit, unitNumber, unitsFor } from ".";
import { nextPathUnit } from "./path";

describe("nextPathUnit", () => {
  const unit = unitsFor("it")[0];

  it("puts an A1 learner of a language with units on its first unfinished unit", () => {
    expect(nextPathUnit({ language: "it", level: "A1" }, [])).toEqual({ unit, started: false });
    const started = [{ unitId: unit.id, steps: { [flatSteps(unit)[0].key]: "2026-12-01T10:00:00Z" }, bestScore: null, testAttempts: 0, passedAt: null }];
    expect(nextPathUnit({ language: "it", level: "A1" }, started)?.started).toBe(true);
  });

  it("is off the path above A1, without units, or once every unit is finished", () => {
    expect(nextPathUnit({ language: "it", level: "A2" }, [])).toBeNull();
    expect(nextPathUnit({ language: "es", level: "A1" }, [])).toBeNull();
    const finish = (u: typeof unit) => ({
      unitId: u.id,
      steps: Object.fromEntries(flatSteps(u).map((s) => [s.key, "2026-12-01T10:00:00Z"])),
      bestScore: 10,
      testAttempts: 1,
      passedAt: "2026-12-01T10:00:00Z",
    });
    expect(nextPathUnit({ language: "it", level: "A1" }, [finish(unit)])).toEqual({ unit: unitsFor("it")[1], started: false });
    expect(nextPathUnit({ language: "it", level: "A1" }, unitsFor("it").map(finish))).toBeNull();
  });

  it("registers the Russian unit 1 as valid", () => {
    expect(getUnit("ru-a1-01-saluer")?.language).toBe("ru");
  });
});

describe("unitNumber", () => {
  it("numbers the units by their place in the language, not their stored order", () => {
    expect(unitNumber(getUnit("ru-a1-01-saluer")!)).toBe(1);
    expect(unitNumber(getUnit("it-a1-01-saluer")!)).toBe(1);
  });
});
