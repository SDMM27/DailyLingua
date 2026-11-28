import { alphabetSchema } from "@dailylingua/schemas";
import { describe, expect, it } from "vitest";
import { alphabetOf, ruAlphabet, visibleAlphabet } from ".";

describe("Russian alphabet", () => {
  it("is valid and found by language", () => {
    expect(alphabetSchema.safeParse(ruAlphabet).success).toBe(true);
    expect(alphabetOf("ru")).toBe(ruAlphabet);
    expect(alphabetOf("it")).toBeUndefined();
  });

  it("has a letter for every letter of its groups, and one Latin form per letter", () => {
    const lowers = new Set(ruAlphabet.letters.map((letter) => letter.lower));
    for (const group of ruAlphabet.groups) for (const letter of group.letters) expect(lowers.has(letter)).toBe(true);
    const latin = ruAlphabet.letters.map((letter) => letter.latin);
    expect(new Set(latin).size).toBe(latin.length);
  });

  it("is a draft until a native speaker approves it", () => {
    expect(ruAlphabet.reviewedOn).toBeNull();
    expect(visibleAlphabet("ru", "hide")).toBeUndefined();
    expect(visibleAlphabet("ru", "show")).toBe(ruAlphabet);
    expect(visibleAlphabet("it", "show")).toBeUndefined();
  });
});
