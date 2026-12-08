import { describe, expect, it } from "vitest";
import { formatMinutes, isoWeekDays, languageProgress, type PathUnitFact, type ProgressFacts } from "./progress";
import { XP_PER } from "./progress-rules";

// 2026-12-03 is a Thursday: its ISO week runs from Monday 2026-11-30 to Sunday 2026-12-06.
const TODAY = "2026-12-03";
const empty: ProgressFacts = { timeZone: "Europe/Paris", activities: [], reviews: [], words: [], productions: [] };
const unit = (n: number, extra: Partial<PathUnitFact> = {}): PathUnitFact => ({
  id: `it-a1-${String(n).padStart(2, "0")}-x`,
  minutes: 20,
  finished: false,
  passedAt: null,
  ...extra,
});

describe("isoWeekDays", () => {
  it("starts on Monday and ends on Sunday", () => {
    const days = isoWeekDays(TODAY);
    expect(days[0]).toBe("2026-11-30");
    expect(days[6]).toBe("2026-12-06");
  });

  it("keeps a Sunday in its own week and a Monday at the start", () => {
    expect(isoWeekDays("2026-12-06")[0]).toBe("2026-11-30");
    expect(isoWeekDays("2026-11-30")[0]).toBe("2026-11-30");
  });
});

describe("languageProgress", () => {
  it("is all zeros without data, with every badge locked", () => {
    const p = languageProgress(empty, "it", [], TODAY);
    expect(p.xp).toBe(0);
    expect(p.weekMinutes).toBe(0);
    expect(p.badges.every((b) => !b.earned)).toBe(true);
    expect(p.badges.some((b) => b.id === "unit-5")).toBe(false); // no units: no path badges
    expect(p.quests.every((q) => q.count === 0)).toBe(true);
  });

  it("reads the day in the user's time zone", () => {
    // 23:30 UTC on Sunday 2026-11-29 is already Monday 00:30 in Paris: it belongs to the new week.
    const facts: ProgressFacts = {
      ...empty,
      activities: [{ language: "it", kind: "reading", sessionId: "s1", minutes: 15, completedAt: "2026-11-29T23:30:00Z" }],
    };
    const p = languageProgress(facts, "it", [], TODAY);
    expect(p.week[0]).toEqual({ date: "2026-11-30", minutes: 15 });
  });

  it("filters by language and splits practice and immersion", () => {
    const facts: ProgressFacts = {
      ...empty,
      activities: [
        { language: "it", kind: "reading", sessionId: "s1", minutes: 10, completedAt: "2026-12-01T10:00:00Z" },
        { language: "it", kind: "writing", sessionId: "s1", minutes: 5, completedAt: "2026-12-01T10:30:00Z" },
        { language: "ru", kind: "listening", sessionId: "s2", minutes: 20, completedAt: "2026-12-01T10:00:00Z" },
      ],
    };
    const p = languageProgress(facts, "it", [], TODAY);
    expect(p.practiceMinutes).toBe(15);
    expect(p.immersionMinutes).toBe(10);
    expect(p.counts.missions).toBe(1);
    expect(p.weekActiveDays).toBe(1);
  });

  it("adds XP and unit minutes for a passed unit, on the day it was passed", () => {
    const units = [unit(1, { finished: true, passedAt: "2026-12-02T09:00:00Z" }), unit(2)];
    const p = languageProgress(empty, "it", units, TODAY);
    expect(p.xp).toBe(XP_PER.unitPassed);
    expect(p.xpWeek).toBe(XP_PER.unitPassed);
    expect(p.week[2].minutes).toBe(20);
    expect(p.unitsDone).toBe(1);
    expect(p.counts.unitsPassed).toBe(1);
  });

  it("separates this week's counts from the totals", () => {
    const facts: ProgressFacts = {
      ...empty,
      reviews: [
        { language: "it", at: "2026-11-20T10:00:00Z" },
        { language: "it", at: "2026-12-02T10:00:00Z" },
      ],
      words: [
        { language: "it", addedOn: "2026-11-20" },
        { language: "it", addedOn: "2026-12-03" },
      ],
      productions: [{ language: "it", at: "2026-12-01T10:00:00Z" }],
    };
    const p = languageProgress(facts, "it", [], TODAY);
    expect(p.xp).toBe(2 * XP_PER.review + XP_PER.production);
    expect(p.xpWeek).toBe(XP_PER.review + XP_PER.production);
    expect(p.quests.find((q) => q.id === "words")?.count).toBe(1);
    expect(p.quests.find((q) => q.id === "reviews")?.count).toBe(1);
  });

  it("earns badges from the counts and lists them first", () => {
    const facts: ProgressFacts = {
      ...empty,
      words: Array.from({ length: 10 }, () => ({ language: "it" as const, addedOn: "2026-11-01" })),
    };
    const units = Array.from({ length: 10 }, (_, i) => unit(i + 1, { finished: true, passedAt: "2026-11-02T10:00:00Z" }));
    const p = languageProgress(facts, "it", units, TODAY);
    const earned = p.badges.filter((b) => b.earned).map((b) => b.id);
    expect(earned).toEqual(expect.arrayContaining(["ten-words", "unit-5", "path-finished"]));
    expect(p.badges.slice(0, earned.length).every((b) => b.earned)).toBe(true);
  });
});

describe("formatMinutes", () => {
  it("formats minutes and hours", () => {
    expect(formatMinutes(0)).toBe("0 min");
    expect(formatMinutes(35)).toBe("35 min");
    expect(formatMinutes(60)).toBe("1 h");
    expect(formatMinutes(400)).toBe("6 h 40");
    expect(formatMinutes(125)).toBe("2 h 05");
  });
});
