"use server";

import { revalidatePath } from "next/cache";
import { speechConsentInputSchema } from "@/lib/schemas/speech";
import type { ActionResult } from "./result";
import { runAction } from "./shared";

/** Gives (true) or withdraws (false) consent to send the voice for transcription. */
export async function setSpeechConsent(input: unknown): Promise<ActionResult> {
  return runAction(speechConsentInputSchema, input, async (repo, consent) => {
    await repo.setSpeechConsent(consent);
    revalidatePath("/mission");
    revalidatePath("/preferences");
  });
}
