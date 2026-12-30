"use server";

import { addPassionInputSchema, removePassionInputSchema, updatePassionInputSchema, type Passion } from "@/lib/schemas/passion";
import type { ActionResult } from "./result";
import { runAction } from "./shared";

export async function addPassion(input: unknown): Promise<ActionResult<Passion>> {
  return runAction(addPassionInputSchema, input, (repo, { label }) => repo.addPassion(label));
}

export async function updatePassion(input: unknown): Promise<ActionResult> {
  return runAction(updatePassionInputSchema, input, (repo, passion) => repo.updatePassion(passion));
}

export async function removePassion(input: unknown): Promise<ActionResult> {
  return runAction(removePassionInputSchema, input, (repo, { id }) => repo.removePassion(id));
}
