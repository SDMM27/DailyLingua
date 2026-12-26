import type { SupabaseClient } from "@supabase/supabase-js";
import { REMINDER_MESSAGE, type PushSender } from "@/lib/push/send";
import type { PushSubscriptionInput } from "@/lib/schemas/push";
import type { Database } from "@/lib/supabase/database.types";
import type { CronRunResult } from "./run-log";

export interface RemindersInput {
  /** Marks the next due users as reminded and returns their devices; empty when nobody is left. */
  claimDue: () => Promise<PushSubscriptionInput[]>;
  /** Null when the VAPID keys are not configured: nothing is claimed. */
  send: PushSender | null;
  removeSubscriptions: (endpoints: string[]) => Promise<void>;
  /** No new batch is claimed once this time is over. */
  deadlineMs: number;
  now?: () => number;
}

const CONCURRENCY = 20;

/**
 * Sends the daily reminder to the users who are due. They are marked before the sending: a failure
 * costs one reminder, never a double one.
 */
export async function runReminders(input: RemindersInput): Promise<CronRunResult> {
  const { claimDue, send, removeSubscriptions, deadlineMs, now = Date.now } = input;
  if (!send) return { status: "ok", stats: { configured: 0 } };

  const startedAt = now();
  const stats = { configured: 1, sent: 0, gone: 0, failed: 0 };
  while (now() - startedAt < deadlineMs) {
    const devices = await claimDue();
    if (devices.length === 0) break;
    const gone: string[] = [];
    for (let i = 0; i < devices.length; i += CONCURRENCY) {
      await Promise.all(
        devices.slice(i, i + CONCURRENCY).map(async (device) => {
          const outcome = await send(device, REMINDER_MESSAGE);
          stats[outcome]++;
          if (outcome === "gone") gone.push(device.endpoint);
        }),
      );
    }
    if (gone.length > 0) await removeSubscriptions(gone);
  }
  return { status: stats.failed > 0 ? "partial" : "ok", stats };
}

/** `claimDue` and `removeSubscriptions` on the database (service role only). */
export function createSupabaseReminderStore(
  client: SupabaseClient<Database>,
): Pick<RemindersInput, "claimDue" | "removeSubscriptions"> {
  return {
    async claimDue() {
      const { data, error } = await client.rpc("claim_due_reminders", {});
      if (error) throw new Error(`Supabase (rappels à envoyer) : ${error.message}`);
      return data.map(({ endpoint, p256dh, auth }) => ({ endpoint, keys: { p256dh, auth } }));
    },
    async removeSubscriptions(endpoints) {
      // One by one: endpoints are long, a list of them would not fit in the request URL.
      for (const endpoint of endpoints) {
        const { error } = await client.from("push_subscriptions").delete().eq("endpoint", endpoint);
        if (error) throw new Error(`Supabase (appareils expirés) : ${error.message}`);
      }
    },
  };
}
