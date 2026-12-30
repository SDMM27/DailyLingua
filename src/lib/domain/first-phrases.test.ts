import { describe, expect, it } from "vitest";
import { unitItemSchema } from "@/lib/schemas/unit";
import { FIRST_PHRASE_LANGUAGES, firstPhrase } from "./first-phrases";
import { gradeUnitItem } from "./units";

const words = (text: string) => text.normalize("NFD").replace(/[\u0301\p{P}]/gu, "").normalize("NFC").toLowerCase().split(/\s+/).sort();

describe("first phrases", () => {
  it.each(FIRST_PHRASE_LANGUAGES)("%s: every accepted answer is valid and can be built from the tiles", (language) => {
    const { item } = firstPhrase(language);
    expect(unitItemSchema.safeParse(item).success).toBe(true);
    for (const answer of [item.answer, ...item.accept]) {
      expect(gradeUnitItem(language, item, answer).correct).toBe(true);
      expect(words(answer)).toEqual(words(item.tokens.join(" ")));
    }
    expect(gradeUnitItem(language, item, item.distractors[0]!).correct).toBe(false);
  });

  it("falls back to Italian for a language without its own phrase", () => {
    expect(firstPhrase("sv").language).toBe("it");
  });
});
