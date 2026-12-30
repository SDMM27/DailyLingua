import { handleCronRequest } from "../run-job";
import { createMissionPreparer } from "@/lib/generation/preparer";
import { createSupabaseDueUsers, createSupabaseGuestCleanup, runDailyMissions } from "@/lib/jobs";

export const maxDuration = 300;

/** Stops starting new users after 240 s, leaving 60 s under maxDuration for the ones in progress. */
const DEADLINE_MS = 240_000;

/** Generates the missions of the users who are due (and drops stale guest accounts), every hour (see .github/workflows/scheduled-jobs.yml).
 * Switched off. Before switching it back on: missions written here do not follow the weekly plan (week-plan.ts), which
 * the app applies when the learner opens the home page. */
export async function GET(request: Request) {
  return handleCronRequest(request, "missions", async (admin) => {
    const { status, ...stats } = await runDailyMissions({
      listDueUsers: createSupabaseDueUsers(admin),
      cleanupGuests: createSupabaseGuestCleanup(admin),
      prepare: createMissionPreparer(admin, { log: console.warn }),
      deadlineMs: DEADLINE_MS,
      log: console.warn,
    });
    return { status, stats };
  });
}
