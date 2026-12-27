import { handleCronRequest } from "../run-job";
import { createSupabaseContentStore } from "@/lib/content/supabase-store";
import { readContentLicensePolicy } from "@/lib/content/policy";
import { createClaudeTopicClassifier } from "@/lib/generation/content-topics";
import { readContentTopicsConfig } from "@/lib/generation/config";
import { runIngestJob } from "@/lib/jobs";

export const maxDuration = 300;

/** RSS / Atom ingestion, once a day by Vercel Cron (see vercel.json), which sends CRON_SECRET itself. */
export async function GET(request: Request) {
  return handleCronRequest(request, "ingest", async (admin) => {
    const store = createSupabaseContentStore(admin);
    const topicsConfig = readContentTopicsConfig();
    const { status, stats } = await runIngestJob({
      store,
      policy: readContentLicensePolicy(),
      topics: topicsConfig.enabled
        ? {
            store,
            classifier: createClaudeTopicClassifier({ apiKeys: topicsConfig.apiKeys, model: topicsConfig.model }),
            // At most about 1,200 contents arrive a day, all languages together: one run keeps up and works
            // through a backlog, newest first. 1,000 is also the API row limit (max_rows). 50 batches, 4 at
            // a time, take about a minute, inside maxDuration after the feeds; a large backlog goes through
            // `npm run content:topics -- --backfill`.
            limit: 1000,
            concurrency: 4,
            learnedOnly: true,
          }
        : undefined,
    });
    return { status, stats };
  });
}
