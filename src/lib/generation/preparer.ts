import type { SupabaseClient } from "@supabase/supabase-js";
import { readContentLicensePolicy } from "@/lib/content/policy";
import type { DateKey } from "@/lib/schemas/common";
import type { ExerciseGenerator } from "@/lib/schemas/generation";
import type { Database } from "@/lib/supabase/database.types";
import { createClaudeGenerator } from "./claude-generator";
import { readGenerationConfig } from "./config";
import { generateMission, proposeContents, type ContentProposal, type GenerateMissionOutcome, type StudyDates } from "./generate-mission";
import type { Language } from "@/lib/schemas/common";
import { replaceMissionSession, type ReplaceSessionOutcome } from "./replace-session";
import { createSupabaseMissionStore } from "./supabase-store";
import { createTemplateGenerator } from "./template-generator";

export interface MissionPreparerOptions {
  /** Default: Claude when configured, the template otherwise (see readGenerationConfig). */
  generator?: ExerciseGenerator;
  log?: (message: string) => void;
}

function resolveGenerator(options: MissionPreparerOptions): ExerciseGenerator {
  if (options.generator) return options.generator;
  const config = readGenerationConfig();
  return config.provider === "claude"
    ? createClaudeGenerator({ apiKeys: config.apiKeys, model: config.model })
    : createTemplateGenerator();
}

/**
 * Builds the function that writes the mission of a user for a day. `client` must be the service
 * role: the mission is written on behalf of the user. Shared by the app, the cron jobs and the
 * CLI script, so it must not import Next.js, React or server-only.
 */
export function createMissionPreparer(
  client: SupabaseClient<Database>,
  options: MissionPreparerOptions = {},
): (userId: string, date: DateKey, choices?: Partial<Record<Language, string>>, studyDates?: StudyDates) => Promise<GenerateMissionOutcome> {
  // Configuration errors surface when the preparer is built, not on the first user.
  const policy = readContentLicensePolicy();
  const generator = resolveGenerator(options);
  const store = createSupabaseMissionStore(client, { policy });
  const { log } = options;
  return (userId, date, choices, studyDates) => generateMission({ userId, date, store, generator, log, choices, studyDates });
}

/**
 * Builds the function that lists the contents a user can choose from for a day's mission. Reads
 * only. Same rules as the preparer: `client` is the service role, only for the signed-in user.
 */
export function createContentProposer(
  client: SupabaseClient<Database>,
  options: Pick<MissionPreparerOptions, "log"> = {},
): (userId: string, date: DateKey, pickedIds?: readonly string[], studyDates?: StudyDates) => Promise<ContentProposal[]> {
  const store = createSupabaseMissionStore(client, { policy: readContentLicensePolicy() });
  return (userId, date, pickedIds, studyDates) => proposeContents({ userId, date, store, log: options.log, pickedIds, studyDates });
}

/**
 * Builds the function that replaces one session of a user's mission with another readable
 * content, with the same generator, store and licence policy as the preparer. Same rules: `client`
 * is the service role, and it must only be called for the signed-in user.
 */
export function createSessionReplacer(
  client: SupabaseClient<Database>,
  options: MissionPreparerOptions = {},
): (userId: string, sessionId: string) => Promise<ReplaceSessionOutcome> {
  const policy = readContentLicensePolicy();
  const generator = resolveGenerator(options);
  const store = createSupabaseMissionStore(client, { policy });
  const { log } = options;
  return (userId, sessionId) => replaceMissionSession({ userId, sessionId, store, generator, log });
}
