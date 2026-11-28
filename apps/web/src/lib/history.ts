import { addDays, isoWeekday, learningDay } from "@dailylingua/core";
import type { HistoryWindow } from "@dailylingua/data";
import { dateKeySchema, type StoredWritingFeedback } from "@dailylingua/schemas";

export const historyViews = ["activity", "productions", "archives"] as const;
export type HistoryView = (typeof historyViews)[number];

/** The view asked for in `?view=`, `activity` when it is absent or unknown. */
export function parseView(value: string | undefined): HistoryView {
  return historyViews.find((view) => view === value) ?? "activity";
}

/** The day asked for in `?day=`: a real calendar day that is not after `today`, otherwise `today`. */
export function parseDay(value: string | undefined, today: string): string {
  const parsed = dateKeySchema.safeParse(value);
  return parsed.success && parsed.data <= today ? parsed.data : today;
}

/** A URL of the history screen: only the parameters that differ from the defaults. */
export function historyHref(params: { view?: HistoryView; day?: string } = {}): string {
  const search = new URLSearchParams();
  if (params.view && params.view !== "activity") search.set("view", params.view);
  if (params.day) search.set("day", params.day);
  const query = search.toString();
  return query === "" ? "/history" : `/history?${query}`;
}

/** The seven days (Monday to Sunday) of the week that holds `day`. */
export function weekOf(day: string): string[] {
  const monday = addDays(day, 1 - isoWeekday(day));
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/** The instants that bound a window of local days, a little wider than the days so any time zone fits. */
export function windowBounds(firstDay: string, lastDay: string): { fromInstant: string; toInstant: string } {
  return { fromInstant: `${addDays(firstDay, -1)}T00:00:00Z`, toInstant: `${addDays(lastDay, 2)}T00:00:00Z` };
}

export type HistoryEvent =
  | { kind: "review"; count: number }
  | { kind: "unit"; unitId: string; language: string }
  | { kind: "session"; language: string }
  | { kind: "production"; id: string; language: string; text: string };

/** Groups what the app recorded by the learner's day, in the order sessions, units, reviews, productions. */
export function groupByDay(window: HistoryWindow, timeZone: string): Map<string, HistoryEvent[]> {
  const days = new Map<string, HistoryEvent[]>();
  const add = (day: string, event: HistoryEvent) => days.set(day, [...(days.get(day) ?? []), event]);
  const reviews = new Map<string, number>();
  for (const session of window.sessions) add(session.day, { kind: "session", language: session.language });
  for (const unit of window.units) add(learningDay(new Date(unit.passedAt), timeZone), { kind: "unit", unitId: unit.unitId, language: unit.language });
  for (const instant of window.reviews) {
    const day = learningDay(new Date(instant), timeZone);
    reviews.set(day, (reviews.get(day) ?? 0) + 1);
  }
  for (const [day, count] of reviews) add(day, { kind: "review", count });
  for (const production of window.productions) {
    add(learningDay(new Date(production.createdAt), timeZone), { kind: "production", id: production.id, language: production.language, text: production.text });
  }
  const order = { session: 0, unit: 1, review: 2, production: 3 } as const;
  for (const events of days.values()) events.sort((a, b) => order[a.kind] - order[b.kind]);
  return days;
}

export type TextSegment = { kind: "text"; text: string } | { kind: "fix"; original: string; corrected: string };

/**
 * Cuts a text at the passages the correction rewrote, in reading order. A correction whose passage is not found (or
 * overlaps one already used) is left out here: it still appears in the list of remarks.
 */
export function segmentText(text: string, corrections: StoredWritingFeedback["feedback"]["corrections"]): TextSegment[] {
  const found = corrections
    .map((correction) => ({ correction, start: text.indexOf(correction.original) }))
    .filter(({ start }) => start >= 0)
    .sort((a, b) => a.start - b.start);
  const segments: TextSegment[] = [];
  let position = 0;
  for (const { correction, start } of found) {
    if (start < position) continue;
    if (start > position) segments.push({ kind: "text", text: text.slice(position, start) });
    segments.push({ kind: "fix", original: correction.original, corrected: correction.corrected });
    position = start + correction.original.length;
  }
  if (position < text.length) segments.push({ kind: "text", text: text.slice(position) });
  return segments;
}
