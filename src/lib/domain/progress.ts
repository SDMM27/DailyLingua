import { addDays, toDateKey } from "@/lib/domain/dates";
import {
  BADGE_RULES,
  IMMERSION_KINDS,
  QUEST_RULES,
  XP_PER,
  type ProgressCounts,
  type WeekCounts,
} from "@/lib/domain/progress-rules";
import type { DateKey, Language } from "@/lib/schemas/common";

/**
 * Everything on the Progress page is derived at read time from facts that already exist: nothing is
 * recorded for it. Times are the estimated minutes of completed activities (like the history), never
 * measured time. An instant is a UTC ISO string; a day is read in the user's time zone.
 */

/** A mission activity ticked as done. */
export interface ActivityFact {
  language: Language;
  kind: string;
  sessionId: string;
  /** `estimated_minutes` of the activity. */
  minutes: number;
  completedAt: string;
}

/** One vocabulary review. */
export interface ReviewFact {
  language: Language;
  at: string;
}

/** One word saved (`addedOn` is already a day in the user's time zone). */
export interface WordFact {
  language: Language;
  addedOn: DateKey;
}

/** One saved written production. */
export interface ProductionFact {
  language: Language;
  at: string;
}

/** The raw facts returned by the repository. */
export interface ProgressFacts {
  timeZone: string;
  activities: ActivityFact[];
  reviews: ReviewFact[];
  words: WordFact[];
  productions: ProductionFact[];
}

/** A unit of the beginner path, with the progress that matters here. */
export interface PathUnitFact {
  id: string;
  /** Estimated minutes of the unit. */
  minutes: number;
  /** Every step done. */
  finished: boolean;
  /** When the test was first passed, if it was. */
  passedAt: string | null;
}

export interface WeekDay {
  date: DateKey;
  minutes: number;
}

export interface QuestProgress {
  id: string;
  label: string;
  count: number;
  target: number;
}

export interface BadgeProgress {
  id: string;
  label: string;
  hint: string;
  earned: boolean;
}

export interface LanguageProgress {
  week: WeekDay[];
  weekMinutes: number;
  weekActiveDays: number;
  counts: ProgressCounts;
  /** Units with every step done (for the path bar). */
  unitsDone: number;
  practiceMinutes: number;
  immersionMinutes: number;
  xp: number;
  xpWeek: number;
  quests: QuestProgress[];
  /** Earned first, then the ones left, each group in the rules' order. */
  badges: BadgeProgress[];
}

/** The seven days of the ISO week (Monday first) containing `today`. */
export function isoWeekDays(today: DateKey): DateKey[] {
  const [y, m, d] = today.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  const monday = addDays(today, -((weekday + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/**
 * Progress of one language. Path units count their `minutes` on the day their test was passed (the
 * only instant that is kept for a whole unit), and 50 XP.
 */
export function languageProgress(
  facts: ProgressFacts,
  language: Language,
  units: readonly PathUnitFact[],
  today: DateKey,
): LanguageProgress {
  const dayOf = (instant: string) => toDateKey(new Date(instant), facts.timeZone);
  const weekDates = isoWeekDays(today);
  const inWeek = (day: DateKey) => day >= weekDates[0] && day <= weekDates[6];

  const activities = facts.activities.filter((a) => a.language === language);
  const reviews = facts.reviews.filter((r) => r.language === language);
  const words = facts.words.filter((w) => w.language === language);
  const productions = facts.productions.filter((p) => p.language === language);
  const passed = units.filter((u) => u.passedAt !== null);

  const minutesByDay = new Map<DateKey, number>();
  const add = (day: DateKey, minutes: number) => minutesByDay.set(day, (minutesByDay.get(day) ?? 0) + minutes);
  for (const a of activities) add(dayOf(a.completedAt), a.minutes);
  for (const u of passed) add(dayOf(u.passedAt!), u.minutes);

  const week = weekDates.map((date) => ({ date, minutes: minutesByDay.get(date) ?? 0 }));
  const practiceMinutes = [...minutesByDay.values()].reduce((a, b) => a + b, 0);
  const immersionMinutes = activities.filter((a) => IMMERSION_KINDS.includes(a.kind)).reduce((s, a) => s + a.minutes, 0);

  const sessions = new Set(activities.map((a) => a.sessionId));
  const weekSessions = new Set(activities.filter((a) => inWeek(dayOf(a.completedAt))).map((a) => a.sessionId));
  const weekReviews = reviews.filter((r) => inWeek(dayOf(r.at))).length;
  const weekWords = words.filter((w) => inWeek(w.addedOn)).length;
  const weekActivities = activities.filter((a) => inWeek(dayOf(a.completedAt))).length;
  const weekProductions = productions.filter((p) => inWeek(dayOf(p.at))).length;
  const weekPassed = passed.filter((u) => inWeek(dayOf(u.passedAt!))).length;

  const counts: ProgressCounts = {
    missions: sessions.size,
    words: words.length,
    reviews: reviews.length,
    productions: productions.length,
    unitsPassed: passed.length,
    unitsTotal: units.length,
  };
  const weekCounts: WeekCounts = { missions: weekSessions.size, words: weekWords, reviews: weekReviews };

  const xpOf = (a: number, r: number, u: number, p: number) =>
    a * XP_PER.activity + r * XP_PER.review + u * XP_PER.unitPassed + p * XP_PER.production;

  const badges = BADGE_RULES.filter((rule) => !rule.needsUnits || units.length > 0).map((rule) => ({
    id: rule.id,
    label: rule.label,
    hint: rule.hint,
    earned: rule.earned(counts),
  }));

  return {
    week,
    weekMinutes: week.reduce((s, d) => s + d.minutes, 0),
    weekActiveDays: week.filter((d) => d.minutes > 0).length,
    counts,
    unitsDone: units.filter((u) => u.finished).length,
    practiceMinutes,
    immersionMinutes,
    xp: xpOf(activities.length, reviews.length, passed.length, productions.length),
    xpWeek: xpOf(weekActivities, weekReviews, weekPassed, weekProductions),
    quests: QUEST_RULES.map((q) => ({ id: q.id, label: q.label, count: q.of(weekCounts), target: q.target })),
    badges: [...badges.filter((b) => b.earned), ...badges.filter((b) => !b.earned)],
  };
}

/** "6 h 40", "35 min", "0 min". */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}
