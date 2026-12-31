import { describe, expect, it } from "vitest";
import { CEFR_LEVELS, CONTENT_TYPES } from "@/lib/schemas/common";
import { WEEK_ACTS, describeAct, weekActs, weekRoad, weekStart, weekStep } from "./week-plan";

const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

describe("weekActs", () => {
  it("keeps the most useful acts of a shorter week, in the order of the week", () => {
    expect(weekActs(7)).toEqual(WEEK_ACTS);
    expect(weekActs(3)).toEqual(["watch", "lesson", "speak"]);
    expect(weekActs(1)).toEqual(["watch"]);
  });
});

describe("weekStep", () => {
  // 2026-12-28 is a Monday.
  it("starts every week on a video", () => {
    expect(weekStart("2027-01-03")).toBe("2026-12-28");
    expect(weekStep(EVERY_DAY, ["2026-12-26", "2026-12-27"], "2026-12-28").act).toBe("watch");
  });

  it("moves on with the days worked, and waits for a missed one", () => {
    expect(weekStep(EVERY_DAY, ["2026-12-28", "2026-12-29"], "2026-12-30")).toMatchObject({ act: "lesson", position: 2 });
    expect(weekStep(EVERY_DAY, ["2026-12-28"], "2026-12-31").act).toBe("listen");
    expect(weekStep(EVERY_DAY, [], "2027-01-03").act).toBe("watch");
  });

  it("does not count today, nor a day the language is not worked on", () => {
    expect(weekStep([1, 3, 5], ["2026-12-28", "2026-12-29", "2026-12-30"], "2026-12-30")).toMatchObject({ act: "lesson", position: 1 });
  });

  it("tells a finished week", () => {
    const week = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"];
    expect(weekStep([1, 2, 3, 4, 5], week, "2027-01-02").complete).toBe(true);
    expect(weekStep([1, 2, 3, 4, 5], week.slice(1), "2027-01-02").complete).toBe(false);
  });

  it("follows the calendar when the days worked are not known", () => {
    expect(weekStep([1, 3, 5], undefined, "2027-01-01").act).toBe("speak");
  });
});

describe("weekRoad", () => {
  const acts = (stops: { act: string }[]) => stops.map((s) => s.act);

  it("puts the days done behind, today in front, and only what still fits before Sunday ahead", () => {
    // Thursday, one day missed: six acts at most this week.
    const road = weekRoad(EVERY_DAY, ["2026-12-28", "2026-12-30"], "2026-12-31", false);
    expect(road.past).toEqual([
      { act: "watch", date: "2026-12-28", state: "done" },
      { act: "listen", date: "2026-12-30", state: "done" },
    ]);
    expect(road.here).toEqual({ act: "lesson", date: "2026-12-31", state: "now" });
    expect(acts(road.ahead)).toEqual(["rewatch", "speak", "free"]);
    expect(weekStep(EVERY_DAY, ["2026-12-28", "2026-12-30"], "2026-12-31").act).toBe(road.here!.act);
  });

  it("moves on to the next place once today is done", () => {
    const road = weekRoad(EVERY_DAY, ["2026-12-28"], "2026-12-29", true);
    expect(acts(road.past)).toEqual(["watch", "listen"]);
    expect(road.here).toEqual({ act: "lesson", date: "2026-12-30", state: "later" });
  });

  it("waits at the next place on a rest day, whatever was studied that day", () => {
    const road = weekRoad([1, 3, 5], ["2026-12-28", "2026-12-29"], "2026-12-29", true);
    expect(road.past).toHaveLength(1);
    expect(road.here).toEqual({ act: "lesson", date: "2026-12-30", state: "later" });
  });

  it("has nowhere left to stand when the week is over", () => {
    expect(weekRoad([1, 3], ["2026-12-28", "2026-12-30"], "2027-01-02", false)).toMatchObject({ here: null, ahead: [] });
    expect(weekRoad(EVERY_DAY, [], "2027-01-03", true).here).toBeNull();
  });
});

describe("describeAct", () => {
  const all = CONTENT_TYPES;

  it("has something for every level, and no own lesson where none can be written", () => {
    for (const level of CEFR_LEVELS) for (const act of WEEK_ACTS) expect(describeAct(act, level, { ownLesson: false, contentTypes: all }).text).not.toBe("");
    expect(describeAct("lesson", "A2", { ownLesson: false, contentTypes: all }).title).toBe("Lire");
    expect(describeAct("lesson", "B1", { ownLesson: true, contentTypes: all }).title).toBe("Ta leçon");
  });

  it("never announces a type of content the learner left out", () => {
    expect(describeAct("listen", "B1", { ownLesson: false, contentTypes: ["video"] }).title).toBe("Regarder encore");
    expect(describeAct("watch", "B1", { ownLesson: false, contentTypes: ["article"] }).title).toBe("Lire ou écouter");
  });
});
