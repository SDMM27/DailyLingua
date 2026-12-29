import { describe, expect, it } from "vitest";
import { checkStress, lookUpStress } from ".";

describe("checkStress", () => {
  it("corrects Russian expressions with the shipped dictionary", async () => {
    expect(await checkStress("ru", ["мо́гильник", "сде́лать при́вивку", "за́мок"])).toEqual([
      "моги́льник",
      "сде́лать приви́вку",
      "замок",
    ]);
  });

  it("shows no stress where the sources disagree", async () => {
    // OpenRussian alone gives "свя́зи" and "по́лчаса", both wrong in these expressions.
    expect(await checkStress("ru", ["в связи́ с", "полчаса́"])).toEqual(["в связи с", "полчаса"]);
  });

  it("corrects Ukrainian expressions with the shipped dictionary", async () => {
    expect(await checkStress("uk", ["пи́тання", "вчитися"])).toEqual(["пита́ння", "вчи́тися"]);
  });

  it("leaves the other languages alone", async () => {
    expect(await checkStress("it", ["perché", "città"])).toEqual(["perché", "città"]);
    expect((await lookUpStress("it", ["città"])).size).toBe(0);
  });

  it("removes the marks when the dictionary cannot be read", async () => {
    const logs: string[] = [];
    const lookUp = () => Promise.reject(new Error("illisible"));
    expect(await checkStress("ru", ["мо́гильник", "вручáть"], { lookUp, log: (m) => logs.push(m) })).toEqual([
      "могильник",
      "вручать",
    ]);
    expect(logs).toEqual(["generation: no stress dictionary for ru: illisible"]);
  });
});
