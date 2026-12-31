import { CEFR_LEVELS, type CefrLevel, type ContentType, type DateKey } from "@/lib/schemas/common";
import { addDays, isoWeekday } from "./dates";
import { WATCH_GOALS } from "./quest";

/** The main act of each day of a full week, in order: one subject, seven ways to come back to it. */
export const WEEK_ACTS = ["watch", "listen", "lesson", "rewatch", "speak", "free", "recall"] as const;
export type WeekAct = (typeof WEEK_ACTS)[number];

/** Which acts a shorter week keeps, the most useful first. */
const BY_USE: readonly WeekAct[] = ["watch", "speak", "lesson", "listen", "recall", "rewatch", "free"];

/** The acts of a week of `size` days, in the order they are done. */
export function weekActs(size: number): WeekAct[] {
  const kept = new Set(BY_USE.slice(0, Math.max(1, size)));
  return WEEK_ACTS.filter((act) => kept.has(act));
}

/** The Monday of the week of `date`. */
export function weekStart(date: DateKey): DateKey {
  return addDays(date, 1 - isoWeekday(date));
}

export interface WeekStep {
  acts: WeekAct[];
  /** Position of today's act in `acts`: the number of days already done this week. */
  position: number;
  act: WeekAct;
  /** Every act of the week was done before today. */
  complete: boolean;
}

/**
 * Where the learner stands in the week. It moves on with the days really worked, so a missed day pushes
 * the rest back and nothing is lost. `days`: ISO weekdays of the language; `studyDates` unknown: every
 * planned day before `today` counts as done.
 */
export function weekStep(days: readonly number[], studyDates: readonly DateKey[] | undefined, today: DateKey): WeekStep {
  const acts = weekActs(new Set(days).size);
  const studied = studyDates && new Set(studyDates);
  let done = 0;
  for (let date = weekStart(today); date < today; date = addDays(date, 1)) {
    if (days.includes(isoWeekday(date)) && (!studied || studied.has(date))) done++;
  }
  const position = Math.min(done, acts.length - 1);
  return { acts, position, act: acts[position], complete: done >= acts.length };
}

/** One place of the week's street. */
export interface RoadStop {
  act: WeekAct;
  date: DateKey;
  state: "done" | "now" | "later";
}

export interface WeekRoad {
  past: RoadStop[];
  /** Where the learner stands: today's act, or the next one once today is done or on a rest day; null when the week is over. */
  here: RoadStop | null;
  ahead: RoadStop[];
}

/**
 * The week of one language as a street. Same rule as `weekStep`, and only the acts that still fit before Sunday are
 * ahead: every Monday starts a new week. `studied`: the days worked on this language.
 */
export function weekRoad(days: readonly number[], studied: readonly DateKey[], today: DateKey, doneToday: boolean): WeekRoad {
  const acts = weekActs(new Set(days).size);
  const start = weekStart(today);
  const planned = Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((date) => days.includes(isoWeekday(date)));
  const isDone = (date: DateKey) => (date < today ? studied.includes(date) : date === today && doneToday);
  const done = planned.filter(isDone);
  const coming = planned.filter((date) => date >= today && !isDone(date));
  const [here = null, ...ahead] = coming
    .slice(0, acts.length - done.length)
    .map((date, i): RoadStop => ({ act: acts[done.length + i], date, state: date === today ? "now" : "later" }));
  return { past: done.map((date, i) => ({ act: acts[i], date, state: "done" })), here, ahead };
}

/** Types of content that lead an act. When the learner has none of them, a video leads. */
export const ACT_TYPES: Record<WeekAct, readonly ContentType[]> = {
  watch: ["video"],
  listen: ["podcast", "interview"],
  lesson: ["article"],
  rewatch: ["video"],
  speak: ["video"],
  free: ["video"],
  recall: ["video"],
};

/**
 * What an act is called and asks for. `ownLesson`: a lesson on a chosen subject can be written at this level.
 * `contentTypes`: the types the learner accepts; an act never announces one they left out.
 */
export function describeAct(
  act: WeekAct,
  level: CefrLevel,
  { ownLesson, contentTypes }: { ownLesson: boolean; contentTypes: readonly ContentType[] },
): { title: string; text: string } {
  const advanced = CEFR_LEVELS.indexOf(level) >= CEFR_LEVELS.indexOf("B2");
  const accepts = (types: readonly ContentType[]) => types.some((type) => contentTypes.includes(type));
  const again = accepts(["video"])
    ? { title: "Regarder encore", text: "Une autre vidéo du même sujet : les mots reviennent." }
    : { title: "Lire ou écouter", text: "Un contenu du sujet de la semaine, à ton niveau." };
  switch (act) {
    case "watch":
      return accepts(["video"]) ? { title: "Regarder", text: WATCH_GOALS[level].goal } : again;
    case "listen":
      return accepts(ACT_TYPES.listen) ? { title: "Écouter", text: "Sans image : repère qui parle, et de quoi." } : again;
    case "lesson":
      if (ownLesson) return { title: "Ta leçon", text: "Une histoire vraie sur un sujet que tu aimes." };
      return accepts(ACT_TYPES.lesson) ? { title: "Lire", text: "Un texte du même sujet : retrouve les mots de la semaine." } : again;
    case "rewatch":
      return again;
    case "speak":
      return advanced
        ? { title: "Donner ton avis", text: "Prépare tes arguments, puis dis-les à voix haute." }
        : { title: "Parler", text: "Écris quelques phrases, puis dis-les à voix haute." };
    case "free":
      return { title: "Ton choix", text: "Prends ce qui te fait envie." };
    case "recall":
      return { title: "Retour sur la semaine", text: "Tes mots et tes phrases à revoir." };
  }
}
