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

  it("is shown in production once the reviewer agents approved it, still waiting for a native speaker", () => {
    expect(ruAlphabet.reviewedOn).toBeNull();
    expect(ruAlphabet.aiReview).toBeDefined();
    expect(visibleAlphabet("ru", "hide")).toBe(ruAlphabet);
    expect(visibleAlphabet("ru", "show")).toBe(ruAlphabet);
    expect(visibleAlphabet("it", "show")).toBeUndefined();
  });

  it("only uses, in the reading words of a group, letters taught so far", () => {
    const taught = new Set<string>();
    for (const group of ruAlphabet.groups) {
      for (const letter of group.letters) taught.add(letter);
      for (const { word } of group.words) {
        for (const char of word.normalize("NFD").replace(/́/g, "").normalize("NFC").toLowerCase()) {
          if (/\p{L}/u.test(char)) expect(taught.has(char), `${char} in ${word} (${group.id})`).toBe(true);
        }
      }
    }
  });
});
