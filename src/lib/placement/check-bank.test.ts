import { describe, expect, it } from "vitest";
import type { PlacementItem } from "@/lib/schemas/placement";
import { checkPlacementBank, FORM_CUE_KNOWN_DEBT, isLoneLongestAnswer } from "./check-bank";
import { buildFlatItems } from "./testing";

const bank = (items: PlacementItem[]) => ({ language: "ru", version: "2026-10-19", items });

describe("checkPlacementBank", () => {
  it("accepts a bank of 60 questions", () => {
    expect(checkPlacementBank("ru", bank(buildFlatItems("ru")))).toEqual([]);
  });

  it("refuses a bank of the wrong size", () => {
    expect(checkPlacementBank("ru", bank(buildFlatItems("ru").slice(1))).length).toBeGreaterThan(0);
  });

  it("refuses a level without 10 questions", () => {
    const items = buildFlatItems("ru");
    items[0] = { ...items[10], id: "ru-a2-1" };
    expect(checkPlacementBank("ru", bank(items)).join("\n")).toMatch(/A1 has 9|A2 has 11/);
  });

  it("refuses a wrong mix of skills", () => {
    const items = buildFlatItems("ru");
    items[0] = { ...items[0], skill: "vocabulary" };
    expect(checkPlacementBank("ru", bank(items)).join("\n")).toMatch(/A1 has 3 grammar/);
  });

  it("refuses unbalanced answer positions", () => {
    const items = buildFlatItems("ru").map((item) => ({ ...item, answer: 0 }));
    expect(checkPlacementBank("ru", bank(items)).join("\n")).toMatch(/answer positions 60\/0\/0\/0/);
  });

  it("refuses a wrong language, duplicate or malformed ids", () => {
    expect(checkPlacementBank("it", bank(buildFlatItems("ru"))).join("\n")).toMatch(/language is ru, expected it/);

    const duplicate = buildFlatItems("ru");
    duplicate[1] = { ...duplicate[1], id: duplicate[0].id };
    expect(checkPlacementBank("ru", bank(duplicate)).join("\n")).toMatch(/duplicate id ru-a1-1/);

    const badId = buildFlatItems("ru");
    badId[0] = { ...badId[0], id: "ru-e-a1-1" };
    expect(checkPlacementBank("ru", bank(badId)).join("\n")).toMatch(/items\.0\.id/);

    const otherLevel = buildFlatItems("ru");
    otherLevel[0] = { ...otherLevel[0], id: "ru-b1-1" };
    expect(checkPlacementBank("ru", bank(otherLevel)).join("\n")).toMatch(/does not match its level/);
  });

  it("refuses a prompt without exactly one gap", () => {
    const items = buildFlatItems("ru");
    items[0] = { ...items[0], prompt: "___ et ___" };
    expect(checkPlacementBank("ru", bank(items)).join("\n")).toMatch(/exactly once/);
  });

  it("refuses a bank where the right answer is too often the only longest option", () => {
    const cued = (items: PlacementItem[], filter: (item: PlacementItem) => boolean) =>
      items.map((item) => {
        if (!filter(item)) return item;
        const options = [...item.options] as PlacementItem["options"];
        options[item.answer] = "la bonne réponse, bien plus longue";
        return { ...item, options };
      });
    const all = cued(buildFlatItems("ru"), () => true);
    expect(checkPlacementBank("ru", bank(all)).join(" | ")).toMatch(/in the bank, .* 100 %/);
    const reading = cued(buildFlatItems("ru"), (item) => item.skill === "reading");
    expect(checkPlacementBank("ru", bank(reading)).join(" | ")).toMatch(/in the reading questions/);
    // A bank of the known debt is not checked yet.
    expect(FORM_CUE_KNOWN_DEBT).toContain("es");
    expect(checkPlacementBank("es", { language: "es", version: "2026-10-19", items: cued(buildFlatItems("es"), () => true) })).toEqual([]);
  });

  it("knows a lone longest answer, and refuses options equal but for case", () => {
    expect(isLoneLongestAnswer({ options: ["aa", "b", "c", "d"], answer: 0 })).toBe(true);
    expect(isLoneLongestAnswer({ options: ["aa", "bb", "c", "d"], answer: 0 })).toBe(false);
    const items = buildFlatItems("ru");
    items[0] = { ...items[0]!, options: ["a", "A", "c", "d"] };
    expect(checkPlacementBank("ru", bank(items))).toContain(`${items[0].id}: two options are the same (ignoring case and spaces)`);
  });
});
