import type { CefrLevel } from "@/lib/schemas/common";
import type { ActivityKind, LanguageSession } from "@/lib/schemas/mission";

/** Screens of a quest, in order. `question` comes once per question. */
const STAGES = ["intro", "question", "content", "phrases", "words", "react", "done"] as const;
export type QuestStage = (typeof STAGES)[number];

export interface QuestStep {
  stage: QuestStage;
  /** Position of the question, for a `question` step. */
  question?: number;
}

const STAGE_KINDS: Partial<Record<QuestStage, readonly ActivityKind[]>> = {
  question: ["comprehension"],
  content: ["reading", "listening", "watching"],
  phrases: ["vocabulary"],
  words: ["recall"],
  react: ["writing", "speaking"],
};

/** The screens a session has something to show on. The questions bear on the title and teaser, so they come before the content. */
export function questSteps(session: Pick<LanguageSession, "questions" | "expressions" | "activities">, dueWords: number): QuestStep[] {
  return STAGES.flatMap((stage): QuestStep[] => {
    if (stage === "question") return session.questions.map((_, question) => ({ stage, question }));
    if (stage === "intro" && session.questions.length === 0) return [];
    if (stage === "phrases" && session.expressions.length === 0) return [];
    if (stage === "words" && !(dueWords > 0 && session.activities.some((a) => a.kind === "recall"))) return [];
    return [{ stage }];
  });
}

/** Activities a screen completes. */
export function stageActivityIds(session: Pick<LanguageSession, "activities">, stage: QuestStage): string[] {
  return session.activities.filter((a) => STAGE_KINDS[stage]?.includes(a.kind)).map((a) => a.id);
}

/** Every activity of the session is done. */
export function sessionDone(session: Pick<LanguageSession, "activities">, done: ReadonlySet<string>): boolean {
  return session.activities.every((a) => done.has(a.id));
}

/**
 * Position of the screen to resume at: the first one with something left. A session not started opens on its first
 * screen, and a finished one starts over.
 */
export function resumeStep(
  session: Pick<LanguageSession, "activities" | "questions">,
  steps: readonly QuestStep[],
  done: ReadonlySet<string>,
  answers: Readonly<Record<string, number>>,
): number {
  const started = session.activities.some((a) => done.has(a.id)) || session.questions.some((q) => q.id in answers);
  if (!started) return 0;
  const open = steps.findIndex(({ stage, question }) => {
    const undone = stageActivityIds(session, stage).some((id) => !done.has(id));
    if (question === undefined) return undone;
    // The questions are one activity, completed on the last one.
    return undone && (!(session.questions[question].id in answers) || question === session.questions.length - 1);
  });
  return Math.max(0, open);
}

/** What to do while watching, by level: from spotting known words to noticing how things are said. */
export const WATCH_GOALS: Record<CefrLevel, { goal: string; phrases: number; subtitles: boolean }> = {
  A1: { goal: "Repère trois mots que tu connais. Tu n’as pas besoin de tout comprendre.", phrases: 1, subtitles: true },
  A2: { goal: "Comprends de quoi on parle, et attrape une phrase utile.", phrases: 1, subtitles: true },
  B1: { goal: "À la fin, tu dois pouvoir raconter la vidéo en deux phrases.", phrases: 2, subtitles: true },
  B2: { goal: "Regarde d’abord sans sous-titres, et attrape deux phrases.", phrases: 2, subtitles: false },
  C1: { goal: "Qui pense quoi ? Écoute le ton autant que les mots.", phrases: 3, subtitles: false },
  C2: { goal: "Regarde sans aide et note les tournures qui te surprennent.", phrases: 3, subtitles: false },
};

/** « 4:05 » */
export function clockTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
