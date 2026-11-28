import type { GrammarCourse, GrammarPoint } from "@dailylingua/schemas";
import { itCourse } from "./courses/it";
import { ruCourse } from "./courses/ru";
import { itCurriculum } from "./curricula/it";
import { ruCurriculum } from "./curricula/ru";

export { itCourse, itCurriculum, ruCourse, ruCurriculum };
export type { CurriculumEntry } from "./curriculum";

/** Languages whose grammar course is offered in `apps/web` (the others stay in the legacy app until they are moved). */
const COURSES: Readonly<Record<string, GrammarCourse>> = { ru: ruCourse, it: itCourse };

/** The curated course of a language, or undefined. Server side: pass one point to the client, never the whole course. */
export function grammarCourseOf(language: string): GrammarCourse | undefined {
  return COURSES[language];
}

/** Share of right answers needed to finish a sheet (and keep it as a review card); shared with the legacy app. */
export const GRAMMAR_PASS_RATIO = 0.6;

/** Whether a run through the exercises is good enough to record the sheet. */
export function grammarSheetPassed(correct: number, total: number): boolean {
  return total > 0 && correct / total >= GRAMMAR_PASS_RATIO;
}

/** Where a point stands in review: a native speaker approved it, an AI pass did, or it is a draft. */
export type GrammarReviewStatus = "native" | "ai" | "draft";

/** Native speaker approval wins over the AI review; neither = draft. */
export function grammarReviewStatus(point: GrammarPoint): GrammarReviewStatus {
  if (point.reviewedOn !== null) return "native";
  return point.aiReview ? "ai" : "draft";
}

/** "show" lists every point; "hide" keeps the native and AI-reviewed ones (drafts are hidden). */
export type DraftPolicy = "show" | "hide";

export function isGrammarPointVisible(point: GrammarPoint, policy: DraftPolicy): boolean {
  return policy === "show" || grammarReviewStatus(point) !== "draft";
}

/** The points of a language the learner may see, in teaching order. */
export function visibleGrammarPoints(language: string, policy: DraftPolicy): GrammarPoint[] {
  return (COURSES[language]?.points ?? []).filter((point) => isGrammarPointVisible(point, policy));
}

/** A visible point of this language, or undefined (unknown id, other language, or a draft hidden by the policy). */
export function findVisibleGrammarPoint(language: string, id: string, policy: DraftPolicy): GrammarPoint | undefined {
  return visibleGrammarPoints(language, policy).find((point) => point.id === id);
}
