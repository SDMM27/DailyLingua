import type { HistoryWindow } from "@dailylingua/data";
import { describe, expect, it } from "vitest";
import { groupByDay, historyHref, parseDay, parseView, segmentText, weekOf, windowBounds } from "./history";

describe("parseView and parseDay", () => {
  it("falls back to the default view", () => {
    expect(parseView("productions")).toBe("productions");
    expect(parseView("nope")).toBe("activity");
    expect(parseView(undefined)).toBe("activity");
  });

  it("keeps a real day that is not in the future, otherwise today", () => {
    expect(parseDay("2026-11-20", "2026-11-28")).toBe("2026-11-20");
    expect(parseDay("2026-12-01", "2026-11-28")).toBe("2026-11-28");
    expect(parseDay("2026-02-31", "2026-11-28")).toBe("2026-11-28");
    expect(parseDay("garbage", "2026-11-28")).toBe("2026-11-28");
    expect(parseDay(undefined, "2026-11-28")).toBe("2026-11-28");
  });
});

describe("historyHref", () => {
  it("only writes what differs from the defaults", () => {
    expect(historyHref()).toBe("/history");
    expect(historyHref({ view: "activity" })).toBe("/history");
    expect(historyHref({ view: "productions" })).toBe("/history?view=productions");
    expect(historyHref({ day: "2026-11-27" })).toBe("/history?day=2026-11-27");
  });
});

describe("weekOf", () => {
  it("runs from Monday to Sunday around any day, across a month end", () => {
    expect(weekOf("2026-11-28")).toEqual(["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"]);
    expect(weekOf("2026-11-29")[0]).toBe("2026-11-23");
    expect(weekOf("2026-12-02")).toContain("2026-11-30");
  });

  it("bounds the instants a day wider on each side", () => {
    expect(windowBounds("2026-11-23", "2026-11-29")).toEqual({ fromInstant: "2026-11-22T00:00:00Z", toInstant: "2026-12-01T00:00:00Z" });
  });
});

describe("groupByDay", () => {
  const window: HistoryWindow = {
    sessions: [{ id: "s", language: "it", day: "2026-11-27" }],
    units: [{ unitId: "it-a1-01", language: "it", passedAt: "2026-11-27T10:00:00Z" }],
    // 02:30 in Rome is still the previous learning day (it starts at 04:00).
    reviews: ["2026-11-27T09:00:00Z", "2026-11-27T09:05:00Z", "2026-11-28T01:30:00Z"],
    productions: [{ id: "p", language: "it", mode: "writing", text: "Ciao", createdAt: "2026-11-27T11:00:00Z" }],
  };

  it("places each event on the learning day, with review counts and a stable order", () => {
    const days = groupByDay(window, "Europe/Rome");
    expect(days.get("2026-11-27")?.map((event) => event.kind)).toEqual(["session", "unit", "review", "production"]);
    expect(days.get("2026-11-27")?.find((event) => event.kind === "review")).toEqual({ kind: "review", count: 3 });
    expect(days.has("2026-11-28")).toBe(false);
  });
});

describe("segmentText", () => {
  const fix = (original: string, corrected: string) => ({ original, corrected, explanation: "x", category: "verb" as const });

  it("cuts the text around the corrected passages in reading order", () => {
    expect(segmentText("Ho andato a casa. Io sono felice.", [fix("sono felice", "sono contento"), fix("Ho andato", "Sono andato")])).toEqual([
      { kind: "fix", original: "Ho andato", corrected: "Sono andato" },
      { kind: "text", text: " a casa. Io " },
      { kind: "fix", original: "sono felice", corrected: "sono contento" },
      { kind: "text", text: "." },
    ]);
  });

  it("skips a passage that is missing or overlaps a previous one, and keeps the whole text with no correction", () => {
    expect(segmentText("abc def", [fix("zzz", "y"), fix("abc", "ABC"), fix("bc d", "q")])).toEqual([
      { kind: "fix", original: "abc", corrected: "ABC" },
      { kind: "text", text: " def" },
    ]);
    expect(segmentText("abc", [])).toEqual([{ kind: "text", text: "abc" }]);
  });
});
