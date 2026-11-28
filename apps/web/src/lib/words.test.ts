import type { WordRow } from "@dailylingua/data";
import { describe, expect, it } from "vitest";
import { filterWords, wordsHref } from "./words";

const word = (id: string, front: string, back: string, list_id: string | null = null): WordRow =>
  ({ id, front, back, context: null, list_id, state: "new", due_at: "2026-11-28T00:00:00Z" });
const words = [word("1", "la stazione", "la gare", "a"), word("2", "il biglietto", "le billet", "b"), word("3", "prenotare", "réserver")];

describe("filterWords", () => {
  it("keeps everything for the whole list and an empty query", () => {
    expect(filterWords(words, "all", "  ")).toHaveLength(3);
  });

  it("filters by list", () => {
    expect(filterWords(words, "a", "").map(({ id }) => id)).toEqual(["1"]);
  });

  it("searches the term and the translation without case or accents", () => {
    expect(filterWords(words, "all", "STAZIONE").map(({ id }) => id)).toEqual(["1"]);
    expect(filterWords(words, "all", "reserver").map(({ id }) => id)).toEqual(["3"]);
    expect(filterWords(words, "b", "gare")).toEqual([]);
  });
});

describe("wordsHref", () => {
  it("leaves out the defaults", () => {
    expect(wordsHref({ list: "all" })).toBe("/library/words");
    expect(wordsHref({ list: "a", q: "ciao", edit: "new", term: "ci ao" })).toBe("/library/words?list=a&q=ciao&edit=new&term=ci+ao");
  });
});
