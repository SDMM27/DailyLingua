"use server";

import { revalidatePath } from "next/cache";
import { setWeekTopicInputSchema } from "@/lib/schemas/week-topic";
import type { ActionResult } from "./result";
import { runAction } from "./shared";

/** « De quoi as-tu envie cette semaine ? »: the subject of this week in one language; it counts from the next quest written. */
export async function setWeekTopic(input: unknown): Promise<ActionResult> {
  const result = await runAction(setWeekTopicInputSchema, input, (repo, choice) => repo.setWeekTopic(choice));
  if (result.ok) revalidatePath("/", "layout");
  return result;
}
