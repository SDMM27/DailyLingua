"use server";

import { revalidatePath } from "next/cache";
import { UserFacingError } from "@/lib/data/errors";
import { readPushConfig } from "@/lib/push/config";
import { CONFIRMATION_MESSAGE, createPushSender } from "@/lib/push/send";
import { enableReminderInputSchema, pushEndpointSchema, reminderHourSchema } from "@/lib/schemas/push";
import type { ActionResult } from "./result";
import { runAction } from "./shared";

/**
 * Turns the daily reminder on for this device and sends a notification at once: the user sees that
 * it works, and a device that cannot be reached is not left "on".
 */
export async function enableReminder(input: unknown): Promise<ActionResult> {
  return runAction(enableReminderInputSchema, input, async (repo, { subscription, hour }) => {
    const config = readPushConfig();
    if (!config) throw new UserFacingError("Les rappels ne sont pas disponibles pour le moment.");
    await repo.setReminderHour(hour);
    await repo.savePushSubscription(subscription);
    if ((await createPushSender(config)(subscription, CONFIRMATION_MESSAGE)) !== "sent") {
      await repo.deletePushSubscription(subscription.endpoint);
      throw new UserFacingError("La notification de test n’est pas partie. Réessaie dans un instant.");
    }
    revalidatePath("/preferences");
  });
}

/** Turns the reminder off for one device. */
export async function disableReminder(endpoint: unknown): Promise<ActionResult> {
  return runAction(pushEndpointSchema, endpoint, async (repo, value) => {
    await repo.deletePushSubscription(value);
    revalidatePath("/preferences");
  });
}

/** Local hour of the reminder, for all the user's devices. */
export async function setReminderHour(hour: unknown): Promise<ActionResult> {
  return runAction(reminderHourSchema, hour, async (repo, value) => {
    await repo.setReminderHour(value);
    revalidatePath("/preferences");
  });
}
