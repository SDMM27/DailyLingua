"use server";

import { revalidatePath } from "next/cache";
import type { UnitTestOutcome } from "@/lib/data/repository";
import { recordUnitStepInputSchema, submitUnitTestInputSchema, type UnitProgress } from "@/lib/schemas/unit";
import type { ActionResult } from "./result";
import { runAction } from "./shared";

/** Records a validated step of a beginner path unit. */
export async function recordUnitStep(input: unknown): Promise<ActionResult<UnitProgress>> {
  const result = await runAction(recordUnitStepInputSchema, input, (repo, data) => repo.recordUnitStep(data));
  if (result.ok) revalidatePath("/");
  return result;
}

/** Grades the end test of a unit on the server; a pass adds the unit's words to « Mes mots ». */
export async function submitUnitTest(input: unknown): Promise<ActionResult<UnitTestOutcome>> {
  const result = await runAction(submitUnitTestInputSchema, input, (repo, data) => repo.submitUnitTest(data));
  if (result.ok) {
    revalidatePath("/");
    revalidatePath("/vocabulaire");
  }
  return result;
}
