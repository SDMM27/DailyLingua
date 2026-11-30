/** State of the session of the day, as the Today screen knows it (the packet loads on the client). */
export type SessionState = "loading" | "ready" | "resume" | "finished" | "empty" | "unavailable";

export interface NextActionInput {
  /** Cards to review today (the wake cards of the session packet). */
  reviewsDue: number;
  /** Whether the session has a text: its reviews are then part of the session, not a stop of their own. */
  sessionHasText: boolean;
  /** The next lesson of the unit of the path, or null (a bilan has none). */
  lesson: { href: string; number: number; started: boolean } | null;
  bilan: { href: string } | null;
  sessionState: SessionState;
  /** Missed sentences to redo, with the link to the first unit that has some. */
  warmups: number;
  warmupHref: string | null;
  /** The daily goal is reached: a lesson is then optional. */
  goalMet: boolean;
}

export type NextAction =
  | { kind: "review"; cards: number; resume: boolean }
  | { kind: "lesson"; href: string; number: number; started: boolean }
  | { kind: "bilan"; href: string }
  | { kind: "session"; resume: boolean }
  | { kind: "warmup"; href: string }
  /** The session is the next thing to do and the packet is not there yet. */
  | { kind: "loading" }
  /** The session is the next thing to do and cannot be offered (load error, offline): its stop says why. */
  | { kind: "none" }
  /** Everything is done: no primary action, an optional lesson to go further. */
  | { kind: "done"; further: { href: string; number: number | null } | null };

/**
 * The one thing to offer first on Today: reviews due, then the lesson of the path (or the bilan of the unit), then the
 * session of the day, then the warm-up; nothing left is the done state. A session with nothing in it (a beginner who
 * has learned nothing yet) is never offered.
 */
export function nextAction(input: NextActionInput): NextAction {
  const { reviewsDue, sessionHasText, lesson, bilan, sessionState, warmups, warmupHref, goalMet } = input;
  const open = sessionState === "ready" || sessionState === "resume";
  if (open && reviewsDue > 0 && !sessionHasText) return { kind: "review", cards: reviewsDue, resume: sessionState === "resume" };
  if (!goalMet) {
    if (lesson) return { kind: "lesson", ...lesson };
    if (bilan) return { kind: "bilan", href: bilan.href };
  }
  if (open) return { kind: "session", resume: sessionState === "resume" };
  if (sessionState === "loading") return { kind: "loading" };
  if (sessionState === "unavailable") return { kind: "none" };
  if (warmups > 0 && warmupHref) return { kind: "warmup", href: warmupHref };
  if (sessionState === "finished" || sessionState === "empty") {
    return { kind: "done", further: lesson ? { href: lesson.href, number: lesson.number } : bilan ? { href: bilan.href, number: null } : null };
  }
  return { kind: "none" };
}
