import { ruCourse } from "@dailylingua/content";
import { describe, expect, it } from "vitest";
import { chooseLevel, isGrammarLevel, nextSheet, sheetNodes } from "./sheets";

const points = ruCourse.points;
const a1 = points.filter((point) => point.level === "A1").map((point) => point.id);

describe("nextSheet", () => {
  it("is the first unfinished sheet in teaching order, undefined when all are done", () => {
    expect(nextSheet(points, new Set())?.id).toBe(a1[0]);
    expect(nextSheet(points, new Set([a1[0]!]))?.id).toBe(a1[1]);
    expect(nextSheet(points, new Set(points.map((point) => point.id)))).toBeUndefined();
  });
});

describe("chooseLevel", () => {
  it("keeps a requested level that has sheets", () => {
    expect(chooseLevel("A2", points, new Set())).toBe("A2");
  });

  it("ignores an unknown level or one without sheets and goes to the next sheet's level", () => {
    expect(chooseLevel("C2", points, new Set(a1))).toBe("A2");
    expect(chooseLevel("zz", points, new Set())).toBe("A1");
    expect(chooseLevel(undefined, points.filter((point) => point.level === "B1"), new Set())).toBe("B1");
  });

  it("falls back to the first level with sheets when all are done, and to A1 with none", () => {
    expect(chooseLevel(undefined, points, new Set(points.map((point) => point.id)))).toBe("A1");
    expect(chooseLevel(undefined, [], new Set())).toBe("A1");
  });
});

describe("sheetNodes", () => {
  it("numbers the sheets of the level from 1 and marks the finished ones", () => {
    const nodes = sheetNodes(points, "A2", new Set([points.find((point) => point.level === "A2")!.id]));
    expect(nodes.map((node) => node.number)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(nodes[0]?.done).toBe(true);
    expect(nodes[1]?.done).toBe(false);
    expect(sheetNodes(points, "C1", new Set())).toEqual([]);
  });

  it("knows the levels", () => {
    expect(isGrammarLevel("B1")).toBe(true);
    expect(isGrammarLevel("C1")).toBe(false);
  });
});
