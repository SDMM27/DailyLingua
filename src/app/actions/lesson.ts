"use server";

import { saveLessonOpinionInputSchema } from "@/lib/schemas/custom-lesson";
import type { ActionResult } from "./result";
import { runAction } from "./shared";

export async function saveLessonOpinion(input: unknown): Promise<ActionResult> {
  return runAction(saveLessonOpinionInputSchema, input, (repo, data) => repo.saveLessonOpinion(data));
}
