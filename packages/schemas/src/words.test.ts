import { describe, expect, it } from "vitest";
import { listStateInputSchema, wordInputSchema } from "./words";

describe("wordInputSchema", () => {
  it("trims the fields and defaults the example to an empty string", () => {
    expect(wordInputSchema.parse({ language: "it", term: " ciao ", translation: " salut " })).toEqual({
      language: "it",
      term: "ciao",
      translation: "salut",
      example: "",
    });
  });

  it("refuses an empty term or translation, values over the bounds and a malformed list", () => {
    const base = { language: "it", term: "a", translation: "b" };
    expect(wordInputSchema.safeParse({ ...base, term: "  " }).success).toBe(false);
    expect(wordInputSchema.safeParse({ ...base, translation: "" }).success).toBe(false);
    expect(wordInputSchema.safeParse({ ...base, term: "x".repeat(121) }).success).toBe(false);
    expect(wordInputSchema.safeParse({ ...base, translation: "x".repeat(301) }).success).toBe(false);
    expect(wordInputSchema.safeParse({ ...base, example: "x".repeat(501) }).success).toBe(false);
    expect(wordInputSchema.safeParse({ ...base, listId: "nope" }).success).toBe(false);
    expect(wordInputSchema.safeParse({ ...base, term: "x".repeat(120), example: "x".repeat(500) }).success).toBe(true);
  });
});

describe("listStateInputSchema", () => {
  it("needs a list id and a boolean", () => {
    expect(listStateInputSchema.safeParse({ listId: "a1000000-0000-4000-8000-0000000000c7", active: false }).success).toBe(true);
    expect(listStateInputSchema.safeParse({ listId: "x", active: true }).success).toBe(false);
  });
});
