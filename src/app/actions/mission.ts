"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { languageSchema } from "@/lib/schemas/common";
import type { PrepareMissionResult, ReplaceContentResult } from "@/lib/data/repository";
import {
  answerQuestionInputSchema,
  reportNoAccessInputSchema,
  saveExpressionInputSchema,
  saveProductionInputSchema,
  setActivityDoneInputSchema,
} from "@/lib/schemas/mission";
import {
  requestWritingFeedbackInputSchema,
  type WritingFeedbackResult,
} from "@/lib/schemas/writing-feedback";
import type { ActionResult } from "./result";
import { runAction } from "./shared";

export async function setActivityDone(input: unknown): Promise<ActionResult> {
  return runAction(setActivityDoneInputSchema, input, (repo, { activityId, done }) =>
    repo.setActivityDone(activityId, done),
  );
}

export async function answerQuestion(input: unknown): Promise<ActionResult> {
  return runAction(answerQuestionInputSchema, input, (repo, { sessionId, questionId, selectedIndex }) =>
    repo.answerQuestion(sessionId, questionId, selectedIndex),
  );
}

export async function saveProduction(input: unknown): Promise<ActionResult> {
  return runAction(saveProductionInputSchema, input, (repo, { sessionId, body }) =>
    repo.saveProduction(sessionId, body),
  );
}

export async function saveExpression(input: unknown): Promise<ActionResult> {
  return runAction(saveExpressionInputSchema, input, (repo, { sessionId, expressionId }) =>
    repo.saveExpression(sessionId, expressionId),
  );
}

/** Writes today's mission if it is missing; the day is the user's today, computed on the server. Call with `{}`. */
export async function prepareTodayMission(input: unknown): Promise<ActionResult<PrepareMissionResult>> {
  // `choices`: the content picked per language among `listContentChoices` (optional).
  const schema = z.object({ choices: z.partialRecord(languageSchema, z.string().min(1).max(64)).optional() });
  const result = await runAction(schema, input, (repo, { choices }) => repo.prepareTodayMission(choices));
  // The page re-renders with the mission in the action's own response (a client-side
  // router.refresh() right after the action was not reliably applied).
  if (result.ok && result.data.status === "ready") refresh();
  return result;
}

/** Finishes the written production of a session and asks for its review (see the repository). */
export async function requestWritingFeedback(input: unknown): Promise<ActionResult<WritingFeedbackResult>> {
  return runAction(requestWritingFeedbackInputSchema, input, (repo, { sessionId, body, fromSpeech }) =>
    repo.requestWritingFeedback(sessionId, body, { fromSpeech: fromSpeech === true }),
  );
}

/** The user cannot read the content of a session: remember it and replace it with another one. */
export async function reportNoAccess(input: unknown): Promise<ActionResult<ReplaceContentResult>> {
  const result = await runAction(reportNoAccessInputSchema, input, (repo, { sessionId }) =>
    repo.replaceInaccessibleContent(sessionId),
  );
  if (result.ok && result.data.status === "ready") refresh();
  return result;
}
