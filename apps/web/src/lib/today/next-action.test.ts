import { describe, expect, it } from "vitest";
import { nextAction, type NextActionInput } from "./next-action";

const lesson = { href: "/parcours/ru/u1", number: 2, started: true };
const base: NextActionInput = {
  reviewsDue: 0, sessionHasText: true, lesson, bilan: null, sessionState: "ready", warmups: 0, warmupHref: null, goalMet: false,
};

describe("nextAction", () => {
  it("offers the reviews first when the session is review-only", () => {
    expect(nextAction({ ...base, reviewsDue: 12, sessionHasText: false })).toEqual({ kind: "review", cards: 12, resume: false });
    expect(nextAction({ ...base, reviewsDue: 12, sessionHasText: false, sessionState: "resume" })).toMatchObject({ kind: "review", resume: true });
  });

  it("leaves the reviews to the session when it has a text", () => {
    expect(nextAction({ ...base, reviewsDue: 12 })).toEqual({ kind: "lesson", ...lesson });
    expect(nextAction({ ...base, reviewsDue: 12, lesson: null, bilan: null })).toEqual({ kind: "session", resume: false });
  });

  it("offers the lesson, or the bilan, before the session", () => {
    expect(nextAction(base)).toEqual({ kind: "lesson", ...lesson });
    expect(nextAction({ ...base, lesson: null, bilan: { href: "/parcours/ru/b1" } })).toEqual({ kind: "bilan", href: "/parcours/ru/b1" });
  });

  it("offers the session once the lesson is not due", () => {
    expect(nextAction({ ...base, goalMet: true })).toEqual({ kind: "session", resume: false });
    expect(nextAction({ ...base, goalMet: true, sessionState: "resume" })).toEqual({ kind: "session", resume: true });
  });

  it("says loading only when the session is the next thing", () => {
    expect(nextAction({ ...base, sessionState: "loading" })).toMatchObject({ kind: "lesson" });
    expect(nextAction({ ...base, goalMet: true, sessionState: "loading" })).toEqual({ kind: "loading" });
    expect(nextAction({ ...base, goalMet: true, sessionState: "unavailable" })).toEqual({ kind: "none" });
  });

  it("offers the warm-up after a finished session", () => {
    expect(nextAction({ ...base, goalMet: true, sessionState: "finished", warmups: 3, warmupHref: "/parcours/ru/u1" })).toEqual({ kind: "warmup", href: "/parcours/ru/u1" });
  });

  it("is done when nothing is left, with an optional lesson", () => {
    expect(nextAction({ ...base, goalMet: true, sessionState: "finished" })).toEqual({ kind: "done", further: { href: lesson.href, number: 2 } });
    expect(nextAction({ ...base, goalMet: true, sessionState: "finished", lesson: null })).toEqual({ kind: "done", further: null });
  });

  it("never offers an empty session to a beginner: the path comes first", () => {
    const beginner = { ...base, lesson: { href: "/parcours/ru/u1", number: 1, started: false }, sessionHasText: false, sessionState: "empty" as const };
    expect(nextAction(beginner)).toEqual({ kind: "lesson", href: "/parcours/ru/u1", number: 1, started: false });
    expect(nextAction({ ...beginner, goalMet: true })).toMatchObject({ kind: "done" });
  });
});
