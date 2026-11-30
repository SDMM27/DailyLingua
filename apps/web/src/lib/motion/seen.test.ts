import { describe, expect, it } from "vitest";
import { previousGoalXp, previousStreak } from "./seen";

describe("previousGoalXp", () => {
  it("returns the XP seen the same day", () => {
    expect(previousGoalXp({ day: "2026-11-30", xp: 12 }, "2026-11-30")).toBe(12);
  });
  it("starts from zero after an earlier day", () => {
    expect(previousGoalXp({ day: "2026-11-29", xp: 40 }, "2026-11-30")).toBe(0);
  });
  it("is null when nothing usable was seen", () => {
    expect(previousGoalXp(null, "2026-11-30")).toBeNull();
    expect(previousGoalXp({ day: 3, xp: "x" }, "2026-11-30")).toBeNull();
  });
});

describe("previousStreak", () => {
  it("accepts a count and rejects the rest", () => {
    expect(previousStreak(4)).toBe(4);
    expect(previousStreak("4")).toBeNull();
    expect(previousStreak(-1)).toBeNull();
  });
});
