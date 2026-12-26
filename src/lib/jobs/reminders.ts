import type { SupabaseClient } from "@supabase/supabase-js";
import { DAILY_MESSAGE, languageMessage, type PushSender } from "@/lib/push/send";
import { languageSchema, type Language } from "@/lib/schemas/common";
import type { PushSubscriptionInput } from "@/lib/schemas/push";
import type { Database } from "@/lib/supabase/database.types";
import type { CronRunResult } from "./run-log";

export interface DueReminder {
  device: PushSubscriptionInput;
  /** The language left to do; null for the daily reminder. */
  language: Language | null;
}

export interface RemindersInput {
  /** Marks the next due users as reminded and returns what to send them; empty when nobody is left. */
  claimDue: () => Promise<DueReminder[]>;
  send: PushSender;
  removeSubscriptions: (endpoints: string[]) => Promise<void>;
  /** No new batch is claimed once this time is over. */
  deadlineMs: number;
  now?: () => number;
}

const CONCURRENCY = 20;

/**
 * Sends the reminders that are due. The users are marked before the sending: a failure costs one
 * reminder, never a double one.
 */
export async function runReminders(input: RemindersInput): Promise<CronRunResult> {
  const { claimDue, send, removeSubscriptions, deadlineMs, now = Date.now } = input;
  const startedAt = now();
  const stats = { sent: 0, gone: 0, failed: 0 };
  while (now() - startedAt < deadlineMs) {
    const reminders = await claimDue();
    if (reminders.length === 0) break;
    const gone = new Set<string>();
    for (let i = 0; i < reminders.length; i += CONCURRENCY) {
      await Promise.all(
        reminders.slice(i, i + CONCURRENCY).map(async ({ device, language }) => {
          const outcome = await send(device, language ? languageMessage(language) : DAILY_MESSAGE);
          stats[outcome]++;
          if (outcome === "gone") gone.add(device.endpoint);
        }),
      );
    }
    if (gone.size > 0) await removeSubscriptions([...gone]);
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
      return data.map(({ endpoint, p256dh, auth, language }) => ({
        device: { endpoint, keys: { p256dh, auth } },
        language: language === null ? null : languageSchema.parse(language),
      }));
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
