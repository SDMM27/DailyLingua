"use server";

import { revalidatePath } from "next/cache";
import { UserFacingError } from "@/lib/data/errors";
import { CONFIRMATION_MESSAGE, createPushSender } from "@/lib/push/send";
import { getPushConfig, registerReminderTarget } from "@/lib/push/server";
import { pushEndpointSchema, pushSubscriptionSchema, reminderHoursSchema } from "@/lib/schemas/push";
import type { ActionResult } from "./result";
import { runAction } from "./shared";

/**
 * Turns the reminders on for this device and sends a notification at once: the user sees that it
 * works, and a device that cannot be reached is not left "on".
 */
export async function enableReminder(input: unknown): Promise<ActionResult> {
  return runAction(pushSubscriptionSchema, input, async (repo, subscription) => {
    const config = await getPushConfig();
    if (!config) throw new UserFacingError("Les rappels ne sont pas disponibles pour le moment.");
    // Before anything is saved: without it the hourly call would never come.
    await registerReminderTarget();
    await repo.savePushSubscription(subscription);
    if ((await createPushSender(config)(subscription, CONFIRMATION_MESSAGE)) !== "sent") {
      await repo.deletePushSubscription(subscription.endpoint);
      throw new UserFacingError("La notification de test n’est pas partie. Réessaie dans un instant.");
    }
    revalidatePath("/preferences");
  });
}

/** Turns the reminders off for one device. */
export async function disableReminder(endpoint: unknown): Promise<ActionResult> {
  return runAction(pushEndpointSchema, endpoint, async (repo, value) => {
    await repo.deletePushSubscription(value);
    revalidatePath("/preferences");
  });
}

/** Which reminders the user wants and at what local hour, for all their devices. */
export async function setReminderHours(input: unknown): Promise<ActionResult> {
  return runAction(reminderHoursSchema, input, async (repo, hours) => {
    await repo.setReminderHours(hours);
    revalidatePath("/preferences");
  });
}
