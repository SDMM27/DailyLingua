import { handleCronRequest } from "../run-job";
import { createSupabaseReminderStore, runReminders } from "@/lib/jobs";
import { loadPushConfig } from "@/lib/push/config";
import { createPushSender } from "@/lib/push/send";

export const maxDuration = 60;

/** Sends the reminders that are due. Called every hour by the database (pg_cron, see 20261226000100_daily_reminder.sql). */
export async function GET(request: Request) {
  return handleCronRequest(request, "reminders", async (admin) =>
    runReminders({
      ...createSupabaseReminderStore(admin),
      send: createPushSender(await loadPushConfig(admin)),
      deadlineMs: 30_000,
    }),
  );
}
