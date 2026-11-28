import { z } from "zod";
import { storedWritingFeedbackSchema } from "@dailylingua/schemas";
import { appSchema, type AppClient } from "./client";
import { readCorrections, type CorrectionRow } from "./writing-feedback";
import { toDataError } from "./errors";
import { fetchAll, unwrap, unwrapRows } from "./query";

export interface HistorySession {
  id: string;
  language: string;
  day: string;
}

export interface HistoryUnit {
  unitId: string;
  language: string;
  passedAt: string;
}

export interface ProductionSummary {
  id: string;
  language: string;
  mode: string;
  text: string;
  createdAt: string;
}

/** What the app recorded in a window of days: completed sessions, passed units, review instants and productions. */
export interface HistoryWindow {
  sessions: HistorySession[];
  units: HistoryUnit[];
  /** `reviewed_at` of every review in the window (the day is the learner's, computed by the caller). */
  reviews: string[];
  productions: ProductionSummary[];
}

const PRODUCTION_COLUMNS = "id, language, mode, text, created_at";

function toSummary(row: { id: string; language: string; mode: string; text: string; created_at: string }): ProductionSummary {
  return { id: row.id, language: row.language, mode: row.mode, text: row.text, createdAt: row.created_at };
}

/**
 * The activity of the signed-in user between two local days (included). `fromInstant` and `toInstant` bound the
 * instants a little wider than the days, so the caller can place each one in the learner's time zone.
 */
export async function readHistoryWindow(
  client: AppClient,
  userId: string,
  window: { firstDay: string; lastDay: string; fromInstant: string; toInstant: string },
): Promise<HistoryWindow> {
  const db = appSchema(client);
  const [sessions, units, reviews, productions] = await Promise.all([
    db.from("session").select("id, language, day").eq("user_id", userId).eq("status", "completed")
      .gte("day", window.firstDay).lte("day", window.lastDay).order("day").order("id"),
    db.from("unit_progress").select("unit_id, language, passed_at").eq("user_id", userId)
      .gte("passed_at", window.fromInstant).lte("passed_at", window.toInstant).order("passed_at"),
    fetchAll((from, to) => db.from("review_log").select("id, reviewed_at").eq("user_id", userId)
      .gte("reviewed_at", window.fromInstant).lte("reviewed_at", window.toInstant).order("id").range(from, to)),
    db.from("production").select(PRODUCTION_COLUMNS).eq("user_id", userId)
      .gte("created_at", window.fromInstant).lte("created_at", window.toInstant).order("created_at").order("id"),
  ]);
  return {
    sessions: unwrapRows(sessions).map(({ id, language, day }) => ({ id, language, day })),
    units: unwrapRows(units).flatMap((row) => row.passed_at ? [{ unitId: row.unit_id, language: row.language, passedAt: row.passed_at }] : []),
    reviews: reviews.map((row) => row.reviewed_at),
    productions: unwrapRows(productions).map(toSummary),
  };
}

/** Every production of the signed-in user, newest first. */
export async function listProductions(client: AppClient, userId: string): Promise<ProductionSummary[]> {
  const rows = await fetchAll((from, to) => appSchema(client).from("production").select(PRODUCTION_COLUMNS)
    .eq("user_id", userId).order("created_at", { ascending: false }).order("id").range(from, to));
  return rows.map(toSummary);
}

/** A correction written by the old app, read tolerantly: any field may be missing or malformed. */
export interface LegacyCorrection {
  strength?: string;
  /** The whole text as corrected, when the old review had one. */
  nativeVersion?: string;
  remarks: { original?: string; corrected?: string; explanation?: string }[];
  scores: { criterion: string; score: number; comment?: string }[];
}

const lenient = <T extends z.ZodType>(schema: T) => schema.optional().catch(undefined);
const legacyFeedbackSchema = z.object({
  strength: lenient(z.string()),
  nativeVersion: lenient(z.string()),
  corrections: lenient(z.array(z.object({ original: lenient(z.string()), corrected: lenient(z.string()), explanation: lenient(z.string()) }).catch({}))),
  scores: lenient(z.record(z.string(), z.object({ score: z.number(), comment: lenient(z.string()) }).catch({ score: Number.NaN }))),
});

/** The old feedback shape (`public.writing_feedback.feedback`, copied as is into `app.correction`), or null when nothing usable is in it. */
export function parseLegacyCorrection(feedback: unknown): LegacyCorrection | null {
  const parsed = legacyFeedbackSchema.safeParse(feedback);
  if (!parsed.success) return null;
  const { strength, nativeVersion, corrections, scores } = parsed.data;
  const remarks = (corrections ?? []).filter((remark) => remark.original || remark.corrected || remark.explanation);
  const grid = Object.entries(scores ?? {}).filter(([, value]) => Number.isFinite(value.score))
    .map(([criterion, value]) => ({ criterion, score: value.score, ...(value.comment ? { comment: value.comment } : {}) }));
  if (!strength && !nativeVersion && remarks.length === 0 && grid.length === 0) return null;
  return { ...(strength ? { strength } : {}), ...(nativeVersion ? { nativeVersion } : {}), remarks, scores: grid };
}

export interface ProductionDetail extends ProductionSummary {
  /** Latest AI correction, or null when there is none or it has the old app shape (see `legacy`). */
  correction: CorrectionRow | null;
  legacy: LegacyCorrection | null;
}

/** One production of the signed-in user with its correction; null when it does not exist or is not theirs. */
export async function readProduction(client: AppClient, userId: string, id: string): Promise<ProductionDetail | null> {
  const db = appSchema(client);
  const row = unwrap(await db.from("production").select(PRODUCTION_COLUMNS).eq("id", id).eq("user_id", userId).maybeSingle());
  if (!row) return null;
  const [correction] = await readCorrections(client, userId, { productionIds: [id] });
  let legacy: LegacyCorrection | null = null;
  if (!correction) {
    const raw = unwrap(await db.from("correction").select("id, feedback").eq("production_id", id).eq("user_id", userId).maybeSingle()) as { feedback: unknown } | null;
    if (raw && !storedWritingFeedbackSchema.safeParse(raw.feedback).success) legacy = parseLegacyCorrection(raw.feedback);
  }
  return { ...toSummary(row), correction: correction ?? null, legacy };
}

export interface ArchivedMission {
  id: string;
  /** Local day of the mission in the old app (`YYYY-MM-DD`), or null when the archive has none. */
  day: string | null;
  completed: boolean;
}

/** Whether the user has any mission of the old app archived (a head count, no payload read). */
export async function hasArchivedMissions(client: AppClient, userId: string): Promise<boolean> {
  const { count, error } = await appSchema(client).from("legacy_record").select("legacy_id", { count: "exact", head: true })
    .eq("user_id", userId).eq("legacy_table", "missions");
  if (error) throw toDataError(error);
  return (count ?? 0) > 0;
}

/** The missions of the old app archived in `app.legacy_record`, newest first. Only the date and the completion are read from the payload. */
export async function listArchivedMissions(client: AppClient, userId: string): Promise<ArchivedMission[]> {
  const rows = await fetchAll((from, to) => appSchema(client).from("legacy_record")
    .select("legacy_id, mission_date:payload->>mission_date, completed_at:payload->>completed_at")
    .eq("user_id", userId).eq("legacy_table", "missions").order("legacy_id").range(from, to));
  return rows.map((row) => ({
    id: row.legacy_id,
    day: typeof row.mission_date === "string" && /^\d{4}-\d{2}-\d{2}/.test(row.mission_date) ? row.mission_date.slice(0, 10) : null,
    completed: typeof row.completed_at === "string",
  })).sort((a, b) => (b.day ?? "").localeCompare(a.day ?? ""));
}
