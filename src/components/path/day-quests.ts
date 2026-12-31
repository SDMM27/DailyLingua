import { loadPathRows, rowHref, type PathRow } from "@/components/path/path-rows";
import { nextQuestLabel, type NextQuest } from "@/components/mission/next-quest";
import type { DailyLinguaRepository } from "@/lib/data/repository";
import { toDateKey } from "@/lib/domain/dates";
import { languageInfo } from "@/lib/domain/languages";
import { sessionDone } from "@/lib/domain/quest";
import { goalsForDate } from "@/lib/domain/schedule";
import { dueToday } from "@/lib/domain/spaced-repetition";
import { sessionMinutes } from "@/lib/domain/time-budget";
import { weekStep, type WeekAct } from "@/lib/domain/week-plan";
import type { DateKey, Language } from "@/lib/schemas/common";
import { CUSTOM_LESSON_LEVELS, type CustomLessonSummary } from "@/lib/schemas/custom-lesson";
import type { LanguageSession } from "@/lib/schemas/mission";
import type { LanguageGoal, Preferences } from "@/lib/schemas/preferences";
import type { VocabularyItem } from "@/lib/schemas/vocabulary";

/** Where one language stands today. */
export interface DayQuest {
  goal: LanguageGoal;
  /** The language is worked on this weekday. */
  worked: boolean;
  /** The days studied since Monday. */
  studied: readonly DateKey[];
  act: WeekAct;
  done: boolean;
  minutes: number;
  /** Today's session, once written. Its own act may still come first (see `ownAct`). */
  session: LanguageSession | null;
  started: boolean;
  /** The quests of the day are written, and none is in this language: nothing more to prepare before tomorrow. */
  leftOut: boolean;
  /** The beginner path takes the place of the week. */
  row: PathRow | null;
  /** On the lesson or the recall day, what replaces the content; null as soon as the content was started. */
  ownAct: { kind: "lesson"; open: CustomLessonSummary | null } | { kind: "recall" } | null;
  dueWords: VocabularyItem[];
}

/** Whether a lesson on a chosen subject can be written for this learner in this language. */
export function canHaveOwnLesson(repo: DailyLinguaRepository, goal: Pick<LanguageGoal, "level">): boolean {
  return repo.canCreateLessons && !repo.isGuest && CUSTOM_LESSON_LEVELS.includes(goal.level);
}

/** The quest of the day of every language of the learner, in their order. */
export async function loadDayQuests(repo: DailyLinguaRepository, preferences: Preferences, today: DateKey): Promise<DayQuest[]> {
  const [mission, weekDates, rows, vocabulary, lists] = await Promise.all([
    repo.getMission(today),
    repo.getWeekDates(),
    loadPathRows(repo, preferences.goals),
    repo.listVocabulary(),
    repo.listVocabularyLists(),
  ]);
  const progress = mission && (await repo.getMissionProgress(mission));
  const completed = new Set(progress?.completedActivityIds);
  const due = dueToday(vocabulary, today, lists);
  const worked = new Set(goalsForDate(preferences.goals, today).map((g) => g.language));
  const quests = preferences.goals.map((goal) => {
    const row = rows.find((r) => r.language === goal.language) ?? null;
    const session = mission?.sessions.find((s) => s.language === goal.language) ?? null;
    const studied = weekDates[goal.language] ?? [];
    return {
      goal,
      studied,
      session,
      worked: worked.has(goal.language),
      act: weekStep(goal.days, studied, today).act,
      row,
      leftOut: mission !== null && session === null && row === null,
      started:
        session !== null && (session.activities.some((a) => a.kind !== "recall" && completed.has(a.id)) || Object.keys(progress?.answers[session.id] ?? {}).length > 0),
      dueWords: due.filter((word) => word.language === goal.language),
      minutes: session ? sessionMinutes(session) : goal.weight,
    };
  });
  const lessonDay = quests.some((q) => q.worked && !q.row && q.act === "lesson" && canHaveOwnLesson(repo, q.goal));
  // Lessons are an extra: when they cannot be read, the content of the day takes their place.
  const lessons = lessonDay ? await repo.listCustomLessons().catch(() => null) : null;

  return quests.map((quest) => {
    const { goal, session, studied, row, started, act } = quest;
    const studiedToday = studied.includes(today);
    if (!quest.worked) return { ...quest, done: false, ownAct: null };
    // A beginner can always go on: a day with something done is a day done.
    if (row) return { ...quest, minutes: row.kind === "unit" ? row.minutes : goal.weight, done: studiedToday, ownAct: null };
    const mine = act === "lesson" && canHaveOwnLesson(repo, goal) ? lessons?.filter((l) => l.language === goal.language) : undefined;
    const lessonDone = mine?.some((l) => l.finishedAt && toDateKey(new Date(l.finishedAt), preferences.timeZone) === today) ?? false;
    // Going on with the content after the lesson of the day does not undo the day.
    if (session && started) return { ...quest, done: lessonDone || sessionDone(session, completed), ownAct: null };
    if (mine) {
      return { ...quest, done: lessonDone, ownAct: { kind: "lesson" as const, open: mine.find((l) => !l.finished) ?? null } };
    }
    if (act === "recall" && (quest.dueWords.length > 0 || studiedToday)) {
      return { ...quest, done: quest.dueWords.length === 0, ownAct: { kind: "recall" as const } };
    }
    return { ...quest, done: false, ownAct: null };
  });
}

/** The quest page of a language; the page itself sends a beginner to their unit. */
export function questHref(language: Language): `/mission?${string}` {
  return `/mission?langue=${language}`;
}

/** Another language with a quest left today: its path decides what it is, so the way there goes through it. */
export function nextQuestAfter(quests: readonly DayQuest[], language: Language): NextQuest | undefined {
  const next = quests.find((q) => q.goal.language !== language && q.worked && !q.done && (!q.leftOut || q.ownAct));
  if (!next) return undefined;
  const href = next.row ? rowHref(next.row) : next.ownAct ? `/?langue=${next.goal.language}` : questHref(next.goal.language);
  return { label: nextQuestLabel(languageInfo(next.goal.language).nameFr, next.minutes), href: href as NextQuest["href"] };
}
