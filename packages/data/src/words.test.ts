import { describe, expect, it } from "vitest";
import { countDueWords, type WordList, type WordRow } from "./words";

const now = new Date("2026-11-28T12:00:00Z");
const word = (patch: Partial<WordRow>): WordRow => ({
  id: "w", front: "a", back: "b", context: null, list_id: null, state: "new", due_at: "2026-11-28T08:00:00Z", ...patch,
});
const lists: WordList[] = [{ id: "on", name: "On", active: true }, { id: "off", name: "Off", active: false }];

describe("countDueWords", () => {
  it("counts the due words that are not suspended, known or in a paused list", () => {
    expect(countDueWords([
      word({ state: "learning" }),
      word({}),
      word({ state: "relearning", list_id: "on" }),
      word({ state: "known" }),
      word({ state: "suspended" }),
      word({ list_id: "off" }),
      word({ due_at: "2026-11-29T08:00:00Z" }),
    ], lists, now)).toBe(2);
    expect(countDueWords([word({ state: "review", list_id: "off" })], lists, now)).toBe(0);
  });

  it("is zero with no word", () => {
    expect(countDueWords([], lists, now)).toBe(0);
  });
});
