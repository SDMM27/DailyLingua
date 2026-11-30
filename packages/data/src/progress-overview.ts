import type { DateKey } from "@dailylingua/schemas";
import { appSchema, type AppClient } from "./client";
import { listSkillEstimates } from "./enrollments";
import { unwrapRows } from "./query";
import { getUnitProgress } from "./unit-progress";

export type ProgressPilotLanguage = "ru" | "it";

/** Loads language-specific evidence and account-wide study days with the signed-in client. */
export async function getProgressOverview(
  client: AppClient,
  userId: string,
  language: ProgressPilotLanguage,
  firstDay: DateKey,
  lastDay: DateKey,
) {
  const [skills, units, days, firstDays, legacyDays, firstLegacyDays] = await Promise.all([
    listSkillEstimates(client, language),
    getUnitProgress(client, userId, language),
    appSchema(client)
      .from("learning_day")
      .select("day")
      .eq("user_id", userId)
      .gte("day", firstDay)
      .lte("day", lastDay)
      .not("first_activity_at", "is", null)
      .order("day"),
    // The first three study days ever: tells a learner who has just started from one coming back after a break.
    appSchema(client)
      .from("learning_day")
      .select("day")
      .eq("user_id", userId)
      .not("first_activity_at", "is", null)
      .order("day")
      .limit(3),
    // The study days taken over from the old app (`migrate_user`): they have no learning day of their own.
    appSchema(client)
      .from("study_day")
      .select("day")
      .eq("user_id", userId)
      .eq("origin", "legacy")
      .gte("day", firstDay)
      .lte("day", lastDay)
      .order("day"),
    appSchema(client)
      .from("study_day")
      .select("day")
      .eq("user_id", userId)
      .eq("origin", "legacy")
      .order("day")
      .limit(3),
  ]);

  return {
    skills,
    passedUnits: units.filter((unit) => unit.passedAt !== null),
    studyDays: mergeDays(unwrapRows(days), unwrapRows(legacyDays)),
    /** At most the first three study days of the account, all time, old app included. */
    firstStudyDays: mergeDays(unwrapRows(firstDays), unwrapRows(firstLegacyDays)).slice(0, 3),
  };
}

/** The distinct days of both sources, in order. */
function mergeDays(...sources: { day: DateKey }[][]): DateKey[] {
  return [...new Set(sources.flat().map((row) => row.day))].sort();
}
