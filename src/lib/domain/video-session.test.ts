import { describe, expect, it } from "vitest";
import { CEFR_LEVELS } from "@/lib/schemas/common";
import type { Activity, LanguageSession } from "@/lib/schemas/mission";
import { clockTime, resumeStage, stageActivityIds, videoStages, WATCH_GOALS } from "./video-session";

const activity = (kind: Activity["kind"]): Activity => ({ id: kind, kind, title: kind, estimatedMinutes: 2 });
const session = {
  activities: [activity("watching"), activity("comprehension"), activity("vocabulary"), activity("recall"), activity("writing")],
  questions: [{ id: "q", prompt: "?", options: ["a", "b"], answerIndex: 0, explanation: "a" }],
  expressions: [{ id: "e", text: "ciao", translation: "salut", example: "Ciao!" }],
} satisfies Pick<LanguageSession, "activities" | "questions" | "expressions">;

describe("video session", () => {
  it("asks about the title before watching, then goes on to the reaction", () => {
    expect(videoStages(session, 4)).toEqual(["warmup", "watch", "phrases", "words", "react", "done"]);
  });

  it("leaves out the screens with nothing to show", () => {
    expect(videoStages({ ...session, questions: [], expressions: [] }, 0)).toEqual(["watch", "react", "done"]);
  });

  it("resumes at the first screen left, and starts over once everything is done", () => {
    const stages = videoStages(session, 4);
    expect(resumeStage(session, stages, new Set())).toBe("warmup");
    expect(resumeStage(session, stages, new Set(["comprehension", "watching"]))).toBe("phrases");
    expect(resumeStage(session, stages, new Set(session.activities.map((a) => a.id)))).toBe("warmup");
  });

  it("knows which activity each screen completes", () => {
    expect(stageActivityIds(session, "watch")).toEqual(["watching"]);
    expect(stageActivityIds(session, "react")).toEqual(["writing"]);
    expect(stageActivityIds(session, "done")).toEqual([]);
  });

  it("has a watching goal for every level", () => {
    for (const level of CEFR_LEVELS) expect(WATCH_GOALS[level].goal).not.toBe("");
  });

  it("writes a time like the player", () => {
    expect([0, 65.9, 754].map(clockTime)).toEqual(["0:00", "1:05", "12:34"]);
  });
});
