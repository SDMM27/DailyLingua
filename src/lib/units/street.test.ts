import { describe, expect, it } from "vitest";
import type { UnitProgress } from "@/lib/schemas/unit";
import { flatSteps } from "@/lib/domain/units";
import { getUnit, unitsFor } from ".";
import { abilities, streetStops } from "./street";

const units = unitsFor("it");
const passed = (unitId: string): UnitProgress => ({
  unitId,
  steps: Object.fromEntries(flatSteps(getUnit(unitId)!).map((step) => [step.key, "2026-12-01T10:00:00Z"])),
  bestScore: 9,
  testAttempts: 1,
  passedAt: "2026-12-01T10:00:00Z",
});

describe("streetStops", () => {
  it("puts a beginner in front of the first unit", () => {
    const stops = streetStops({ language: "it", level: "A1" }, []);
    expect(stops).toHaveLength(units.length);
    expect(stops.map((s) => s.state)).toEqual(["now", ...Array(units.length - 1).fill("later")]);
  });

  it("moves on once a unit is finished", () => {
    const stops = streetStops({ language: "it", level: "A1" }, [passed(units[0]!.id)]);
    expect(stops.slice(0, 3).map((s) => s.state)).toEqual(["done", "now", "later"]);
  });

  it("points at no unit above A1", () => {
    expect(streetStops({ language: "it", level: "B1" }, []).every((s) => s.state === "later")).toBe(true);
  });

  it("is empty for a language without units", () => {
    expect(streetStops({ language: "sv", level: "A1" }, [])).toEqual([]);
  });
});

describe("abilities", () => {
  it("lists what is learned, and what the current unit brings", () => {
    const { mastered, upcoming } = abilities(streetStops({ language: "it", level: "A1" }, [passed(units[0]!.id)]));
    expect([...mastered].reverse()).toEqual(units[0]!.canDo.map((c) => c.text.fr));
    expect(upcoming).toEqual(units[1]!.canDo.map((c) => c.text.fr));
  });
});
