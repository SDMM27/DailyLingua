"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { musicStyleSchema } from "@/lib/schemas/music";
import type { ActionResult } from "./result";
import { runAction } from "./shared";

const musicStylesInputSchema = z
  .array(musicStyleSchema)
  .refine((styles) => new Set(styles).size === styles.length, { message: "Chaque style ne peut apparaître qu’une fois" });

/** Saves the music styles chosen on the mission's « Pour aller plus loin » card. */
export async function saveMusicStyles(input: unknown): Promise<ActionResult> {
  return runAction(musicStylesInputSchema, input, async (repo, styles) => {
    await repo.saveMusicStyles(styles);
    revalidatePath("/mission");
  });
}
