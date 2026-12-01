import { completePlacementInput, placementBankSchema } from "@dailylingua/schemas";
import { describe, expect, it } from "vitest";
import { isPlacementLanguage, itBank, PLACEMENT_LANGUAGES, placementBankOf, ruBank } from ".";
import { checkPlacementBank, isLoneLongestAnswer, loneLongestShare } from "./check";

describe("placement banks", () => {
  it.each([["ru", ruBank], ["it", itBank]] as const)("%s has a valid bank of its own language", (code, bank) => {
    expect(placementBankSchema.safeParse(bank).success).toBe(true);
    expect(bank.language).toBe(code);
    expect(bank.items.every((item) => item.id.startsWith(`${code}-`))).toBe(true);
  });

  it("is served for the languages that offer the test and for no other", () => {
    expect(PLACEMENT_LANGUAGES).toEqual(["ru", "it"]);
    expect(placementBankOf("ru")).toBe(ruBank);
    expect(placementBankOf("it")).toBe(itBank);
    expect(placementBankOf("es")).toBeNull();
    expect(isPlacementLanguage("it")).toBe(true);
    expect(isPlacementLanguage("fr")).toBe(false);
  });
});

describe("checkPlacementBank", () => {
  it.each([["ru", ruBank], ["it", itBank]] as const)("%s gives no form cue", (_code, bank) => {
    expect(checkPlacementBank(bank)).toEqual([]);
  });

  it("spots a right answer that is the only longest option", () => {
    expect(isLoneLongestAnswer({ options: ["a", "bb", "ccc", "dd"], answer: 2 })).toBe(true);
    expect(isLoneLongestAnswer({ options: ["a", "ccc", "ccc", "dd"], answer: 2 })).toBe(false);
    expect(isLoneLongestAnswer({ options: ["a", "bb", "ccc", "dd"], answer: 1 })).toBe(false);
    expect(isLoneLongestAnswer({ options: [" ж ", "жж", "ж", "ж"], answer: 1 })).toBe(true);
    expect(loneLongestShare([])).toBe(0);
  });

  it("refuses a bank where the longest option is too often right, or two options are the same", () => {
    const cued = {
      ...itBank,
      items: itBank.items.map((item) => {
        const options = [...item.options] as typeof item.options;
        options[item.answer] = "x".repeat(120);
        return { ...item, options };
      }),
    };
    expect(checkPlacementBank(cued).map((v) => v.message)).toEqual([
      expect.stringContaining("in the bank"),
      expect.stringContaining("in the reading questions"),
    ]);
    const first = itBank.items[0]!;
    const duplicated = {
      ...itBank,
      items: [{ ...first, options: [first.options[0], ` ${first.options[0].toUpperCase()} `, first.options[2], first.options[3]] as typeof first.options }, ...itBank.items.slice(1)],
    };
    expect(checkPlacementBank(duplicated)).toContainEqual({ itemId: first.id, message: expect.stringContaining("same") });
  });
});

describe("completePlacementInput", () => {
  const valid = { language: "it", startLevel: "A2", answers: [{ itemId: "it-a2-1", choice: null }], chosenLevel: "B1" };

  it("accepts a finished test and refuses what is not one", () => {
    expect(completePlacementInput.safeParse(valid).success).toBe(true);
    expect(completePlacementInput.safeParse({ ...valid, answers: [] }).success).toBe(false);
    expect(completePlacementInput.safeParse({ ...valid, startLevel: "A0" }).success).toBe(false);
    expect(completePlacementInput.safeParse({ ...valid, answers: Array.from({ length: 31 }, () => valid.answers[0]) }).success).toBe(false);
    expect(completePlacementInput.safeParse({ ...valid, answers: [{ itemId: "it-a2-1", choice: 4 }] }).success).toBe(false);
    expect(completePlacementInput.safeParse({ ...valid, estimate: "C2" }).success).toBe(false);
  });
});
