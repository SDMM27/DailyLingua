import { describe, expect, it } from "vitest";
import { CEFR_LEVELS } from "@/lib/schemas/common";
import type { Activity, LanguageSession } from "@/lib/schemas/mission";
import { clockTime, questSteps, resumeStep, sessionDone, stageActivityIds, WATCH_GOALS } from "./quest";

const activity = (kind: Activity["kind"]): Activity => ({ id: kind, kind, title: kind, estimatedMinutes: 2 });
const session = {
  activities: [activity("watching"), activity("comprehension"), activity("vocabulary"), activity("recall"), activity("writing")],
  questions: ["q1", "q2"].map((id) => ({ id, prompt: "?", options: ["a", "b"], answerIndex: 0, explanation: "a" })),
  expressions: [{ id: "e", text: "ciao", translation: "salut", example: "Ciao!" }],
} satisfies Pick<LanguageSession, "activities" | "questions" | "expressions">;

const names = (steps: ReturnType<typeof questSteps>) => steps.map(({ stage, question }) => (question === undefined ? stage : `${stage} ${question}`));

describe("quest", () => {
  it("asks about the title, one question at a time, before the content, then goes on to the reaction", () => {
    expect(names(questSteps(session, 4))).toEqual(["intro", "question 0", "question 1", "content", "phrases", "words", "react", "done"]);
  });

  it("leaves out the screens with nothing to show", () => {
    expect(names(questSteps({ ...session, questions: [], expressions: [] }, 0))).toEqual(["content", "react", "done"]);
  });

  it("resumes at the first screen left, and starts over once everything is done", () => {
    const steps = questSteps(session, 4);
    const at = (done: string[], answers: Record<string, number> = {}) => names([steps[resumeStep(session, steps, new Set(done), answers)]])[0];
    expect(at([])).toBe("intro");
    expect(at([], { q1: 0 })).toBe("question 1");
    expect(at([], { q1: 0, q2: 1 })).toBe("question 1");
    expect(at(["comprehension", "watching"])).toBe("phrases");
    expect(at(session.activities.map((a) => a.id), { q1: 0, q2: 0 })).toBe("intro");
  });

  it("knows which activity each screen completes, whatever the type of content", () => {
    expect(stageActivityIds(session, "content")).toEqual(["watching"]);
    expect(stageActivityIds({ activities: [activity("reading")] }, "content")).toEqual(["reading"]);
    expect(stageActivityIds(session, "react")).toEqual(["writing"]);
    expect(stageActivityIds(session, "done")).toEqual([]);
  });

  it("is done once every activity is", () => {
    expect(sessionDone(session, new Set(["watching"]))).toBe(false);
    expect(sessionDone(session, new Set(session.activities.map((a) => a.id)))).toBe(true);
  });

  it("has a watching goal for every level", () => {
    for (const level of CEFR_LEVELS) expect(WATCH_GOALS[level].goal).not.toBe("");
  });

  it("writes a time like the player", () => {
    expect([0, 65.9, 754].map(clockTime)).toEqual(["0:00", "1:05", "12:34"]);
  });
});
