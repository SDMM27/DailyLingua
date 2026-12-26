import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { loadPushConfig, saveReminderTarget, type PushConfig } from "./config";

let cached: PushConfig | undefined;

/** The push keys, or null when reminders cannot work here (no service key, migration not applied yet). */
export async function getPushConfig(): Promise<PushConfig | null> {
  try {
    return (cached ??= await loadPushConfig(createSupabaseAdminClient()));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return null;
  }
}

export async function registerReminderTarget(): Promise<void> {
  await saveReminderTarget(createSupabaseAdminClient());
}
