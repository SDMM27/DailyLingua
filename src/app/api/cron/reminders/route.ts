import { handleCronRequest } from "../run-job";
import { createSupabaseReminderStore, runReminders } from "@/lib/jobs";
import { readPushConfig } from "@/lib/push/config";
import { createPushSender } from "@/lib/push/send";

export const maxDuration = 60;

/** Sends the daily reminders, every hour (called by the database: see 20261226000200_reminder_schedule.sql). */
export async function GET(request: Request) {
  return handleCronRequest(request, "reminders", async (admin) => {
    const config = readPushConfig();
    return runReminders({
      ...createSupabaseReminderStore(admin),
      send: config && createPushSender(config),
      deadlineMs: 30_000,
    });
  });
}
