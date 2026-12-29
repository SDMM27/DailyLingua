import { describe, expect, it } from "vitest";
import { LANGUAGE_REGISTRY } from "./languages";
import { correctStress, STRESS_MARK, stressKeys, stripStress } from "./stress";

describe("stripStress", () => {
  it("removes the stress marks and keeps the letters", () => {
    expect(stripStress(`сло${STRESS_MARK}во`)).toBe("слово");
    expect(stripStress("по большо́му счёту")).toBe("по большому счёту");
  });

  it("keeps letters that carry their own diacritic", () => {
    expect(stripStress("счёт")).toBe("счёт");
    expect(stripStress("é")).toBe("é");
  });
});

describe("languages that mark stress", () => {
  it("are Russian and Ukrainian", () => {
    const codes = Object.values(LANGUAGE_REGISTRY)
      .filter((l) => "markStress" in l)
      .map((l) => l.code);
    expect(codes).toEqual(["ru", "uk"]);
  });
});

describe("correctStress", () => {
  const dictionary = new Map([
    ["могильник", [3]],
    ["замок", [1, 3]],
    ["вручать", [4]],
    ["награду", [4]],
    ["трёхлетний", [5]],
    ["учётом", [2]],
    ["чему", [3]],
    ["либо", [1]],
    ["м'ясо", [2]],
  ]);

  it("moves a wrong mark and adds a missing one", () => {
    expect(correctStress("мо́гильник", dictionary)).toBe("моги́льник");
    expect(correctStress("Могильник", dictionary)).toBe("Моги́льник");
  });

  it("moves a mark written after a consonant", () => {
    expect(correctStress(`мог${STRESS_MARK}ильник`, dictionary)).toBe("моги́льник");
  });

  it("removes the mark of an unknown or ambiguous word", () => {
    expect(correctStress("за́мок", dictionary)).toBe("замок");
    expect(correctStress("неве́домый", dictionary)).toBe("неведомый");
  });

  it("leaves one-syllable words and ё without a mark", () => {
    expect(correctStress("го́д", dictionary)).toBe("год");
    expect(correctStress("с учётом", dictionary)).toBe("с учётом");
    expect(correctStress("трёхлетний", dictionary)).toBe("трёхле́тний");
  });

  it("replaces stressed Latin letters inside Cyrillic words only", () => {
    expect(correctStress("вручáть награ́ду", dictionary)).toBe("вруча́ть награ́ду");
    expect(correctStress("café", dictionary)).toBe("café");
  });

  it("does not stress the particle of a hyphenated word", () => {
    expect(correctStress("чему́-либо", dictionary)).toBe("чему́-либо");
  });

  it("finds words whatever their apostrophe and case", () => {
    expect(stressKeys("М’ясо, чему́-либо")).toEqual(["м'ясо", "чему", "либо"]);
    expect(correctStress("м’ясо", dictionary)).toBe("м’я́со");
  });
});
