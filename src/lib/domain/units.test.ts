import { describe, expect, it } from "vitest";
import { getUnit, unitsFor } from "@/lib/units";
import { firstOpenStep, flatSteps, gradeUnitItem, gradeUnitTest, stepValidated, unitFinished, unitVocabulary } from "./units";

const unit = getUnit("it-a1-01-saluer")!;
const item = (id: string) => unit.items.find((entry) => entry.id === id)!;

describe("beginner path units", () => {
  it("loads the ported units through the schema", () => {
    expect(unitsFor("it").map((entry) => entry.id)).toEqual(["it-a1-01-saluer"]);
    expect(flatSteps(unit).map((step) => step.key)).toEqual(["l1:dialogue", "l1:key_phrases", "l2:grammar", "l2:exercises", "l3:conversation", "l3:test"]);
    expect(unitsFor("ru").map((u) => u.id)).toEqual(["ru-a1-01-saluer"]);
  });

  it("grades typed answers with the old app's normalisation and accepts an accent slip as a near miss", () => {
    const cloze = unit.items.find((entry) => entry.kind === "cloze" && entry.accept.some((key) => /[àèéìòù]/.test(key)));
    if (cloze?.kind === "cloze") {
      const key = cloze.accept[0]!;
      expect(gradeUnitItem("it", cloze, key.toUpperCase())).toEqual({ correct: true, nearMiss: false });
      expect(gradeUnitItem("it", cloze, key.normalize("NFD").replace(/\p{M}/gu, ""))).toEqual({ correct: true, nearMiss: true });
    }
    expect(gradeUnitItem("it", item("i20"), "a").correct).toBe(true);
    expect(gradeUnitItem("it", item("i20"), "b").correct).toBe(false);
  });

  it("validates a step on its threshold and grades the test", () => {
    expect(stepValidated(unit, "l1", "key_phrases", [{ itemId: "i03", correct: true }])).toBe(false);
    expect(stepValidated(unit, "l1", "key_phrases", [{ itemId: "i03", correct: true }, { itemId: "i04", correct: true }])).toBe(true);
    const none = gradeUnitTest(unit, []);
    expect(none).toMatchObject({ valid: true, score: 0, passed: false });
    expect(gradeUnitTest(unit, [{ itemId: "i01", answer: "a" }])).toMatchObject({ valid: false });
  });

  it("knows where a learner stands", () => {
    expect(firstOpenStep(unit, null)).toBe(0);
    const steps = Object.fromEntries(flatSteps(unit).slice(0, 2).map((step) => [step.key, "2026-12-01T00:00:00Z"]));
    expect(firstOpenStep(unit, { unitId: unit.id, steps, bestScore: null, testAttempts: 0, passedAt: null })).toBe(2);
    expect(unitFinished(unit, { unitId: unit.id, steps, bestScore: 10, testAttempts: 1, passedAt: "2026-12-01T00:00:00Z" })).toBe(false);
  });

  it("lists the new words for « Mes mots », without names", () => {
    const words = unitVocabulary(unit);
    expect(words.map((word) => word.term)).toContain("piacere");
    expect(words.map((word) => word.term)).not.toContain("Giulia");
    expect(new Set(words.map((word) => word.term.toLowerCase())).size).toBe(words.length);
    expect(words.every((word) => word.translation.length <= 200)).toBe(true);
  });
});
