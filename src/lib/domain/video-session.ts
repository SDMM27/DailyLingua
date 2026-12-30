import type { CefrLevel } from "@/lib/schemas/common";
import type { ActivityKind, LanguageSession } from "@/lib/schemas/mission";

/** Screens of a video session, in order. */
export const VIDEO_STAGES = ["warmup", "watch", "phrases", "words", "react", "done"] as const;
export type VideoStage = (typeof VIDEO_STAGES)[number];

const STAGE_KINDS: Record<Exclude<VideoStage, "done">, readonly ActivityKind[]> = {
  warmup: ["comprehension"],
  watch: ["watching"],
  phrases: ["vocabulary"],
  words: ["recall"],
  react: ["writing", "speaking"],
};

/** The screens a session has something to show on. The questions bear on the title and teaser, so they come before watching. */
export function videoStages(session: Pick<LanguageSession, "questions" | "expressions" | "activities">, dueWords: number): VideoStage[] {
  return VIDEO_STAGES.filter((stage) => {
    if (stage === "warmup") return session.questions.length > 0;
    if (stage === "phrases") return session.expressions.length > 0;
    if (stage === "words") return dueWords > 0 && session.activities.some((a) => a.kind === "recall");
    return true;
  });
}

/** Activities a screen completes. */
export function stageActivityIds(session: Pick<LanguageSession, "activities">, stage: VideoStage): string[] {
  if (stage === "done") return [];
  return session.activities.filter((a) => STAGE_KINDS[stage].includes(a.kind)).map((a) => a.id);
}

/** Where to resume: the first screen with an activity left. A finished session starts over. */
export function resumeStage(session: Pick<LanguageSession, "activities">, stages: readonly VideoStage[], done: ReadonlySet<string>): VideoStage {
  const open = stages.find((stage) => stageActivityIds(session, stage).some((id) => !done.has(id)));
  return open ?? stages[0];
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
