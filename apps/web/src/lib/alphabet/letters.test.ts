import { ruAlphabet } from "@dailylingua/content";
import { describe, expect, it } from "vitest";
import { buildPractice, letterShown, pickPracticeLetters, PRACTICE_OPTIONS, PRACTICE_SIZE, seenLetters } from "./letters";

const first = ruAlphabet.groups[0]!;
const lower = (index: number) => ruAlphabet.letters[index]!.lower;

describe("seenLetters", () => {
  it("counts a letter card and the letters of a migrated group card", () => {
    expect([...seenLetters(ruAlphabet, [lower(3)])]).toEqual([lower(3)]);
    expect(seenLetters(ruAlphabet, [first.id])).toEqual(new Set(first.letters));
  });

  it("ignores refs that are neither a letter of the alphabet nor one of its groups", () => {
    expect(seenLetters(ruAlphabet, ["x", "ru-alphabet-99", "it-alphabet-1"]).size).toBe(0);
  });
});

describe("pickPracticeLetters", () => {
  it("picks the unseen letters first, in alphabet order", () => {
    const picked = pickPracticeLetters(ruAlphabet, new Set([lower(0)]), () => 0);
    expect(picked.map((letter) => letter.lower)).toEqual(ruAlphabet.letters.slice(1, 1 + PRACTICE_SIZE).map((letter) => letter.lower));
  });

  it("completes with seen letters when fewer than 5 are unseen, without repeating one", () => {
    const seen = new Set(ruAlphabet.letters.map((letter) => letter.lower));
    const unseen = ruAlphabet.letters.slice(-2).map((letter) => letter.lower);
    for (const letter of unseen) seen.delete(letter);
    const picked = pickPracticeLetters(ruAlphabet, seen).map((letter) => letter.lower);
    expect(picked).toHaveLength(PRACTICE_SIZE);
    expect(picked.slice(0, 2)).toEqual(unseen);
    expect(new Set(picked).size).toBe(PRACTICE_SIZE);
  });
});

describe("buildPractice", () => {
  it("offers distinct readings, the right one at the answer index", () => {
    const letters = pickPracticeLetters(ruAlphabet, new Set());
    const questions = buildPractice(ruAlphabet, letters);
    expect(questions).toHaveLength(PRACTICE_SIZE);
    questions.forEach((question, index) => {
      expect(question.options).toHaveLength(PRACTICE_OPTIONS);
      expect(new Set(question.options).size).toBe(PRACTICE_OPTIONS);
      expect(question.options[question.answer]).toBe(letters[index]!.latin);
      expect(question.key).toBe(letters[index]!.lower);
    });
  });

  it("shows a letter that cannot stand alone through its display form", () => {
    expect(letterShown({ upper: "A", display: "B" })).toBe("B");
    expect(letterShown({ upper: "A" })).toBe("A");
  });
});
