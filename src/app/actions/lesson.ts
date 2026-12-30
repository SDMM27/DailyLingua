"use server";

import { saveLessonFeedbackInputSchema, saveLessonOpinionInputSchema } from "@/lib/schemas/custom-lesson";
import type { ActionResult } from "./result";
import { runAction } from "./shared";

export async function saveLessonOpinion(input: unknown): Promise<ActionResult> {
  return runAction(saveLessonOpinionInputSchema, input, (repo, data) => repo.saveLessonOpinion(data));
}

export async function saveLessonFeedback(input: unknown): Promise<ActionResult> {
  return runAction(saveLessonFeedbackInputSchema, input, (repo, data) => repo.saveLessonFeedback(data));
}
