/**
 * The scales behind XP, badges and weekly quests, in one place. XP, badges and quests are computed from
 * existing data at read time (nothing is stored), so changing a number here changes the past too:
 * bump `PROGRESS_RULES_VERSION` when you do, and say so in the release notes.
 */
export const PROGRESS_RULES_VERSION = 1;

/** XP earned per action (per language). */
export const XP_PER = {
  /** A mission activity ticked as done. */
  activity: 10,
  /** A vocabulary review, whatever the grade. */
  review: 1,
  /** A unit of the beginner path whose test was passed. */
  unitPassed: 50,
  /** A written production (a saved text). */
  production: 20,
} as const;

/** What the badges and quests count, for one language. */
export interface ProgressCounts {
  missions: number;
  words: number;
  reviews: number;
  productions: number;
  unitsPassed: number;
  /** Published units of the path for the language; 0 when it has none. */
  unitsTotal: number;
}

export interface BadgeRule {
  id: string;
  label: string;
  hint: string;
  /** Only meaningful for a language that has units. */
  needsUnits?: boolean;
  earned: (counts: ProgressCounts) => boolean;
}

export const BADGE_RULES: readonly BadgeRule[] = [
  { id: "first-mission", label: "Première mission", hint: "Terminer une étape d’une mission", earned: (c) => c.missions >= 1 },
  { id: "ten-missions", label: "Dix missions", hint: "Pratiquer dix missions", earned: (c) => c.missions >= 10 },
  { id: "ten-words", label: "Dix mots sauvés", hint: "Garder dix mots dans ton vocabulaire", earned: (c) => c.words >= 10 },
  { id: "hundred-words", label: "Cent mots", hint: "Garder cent mots dans ton vocabulaire", earned: (c) => c.words >= 100 },
  { id: "hundred-reviews", label: "Cent révisions", hint: "Réviser cent fois", earned: (c) => c.reviews >= 100 },
  { id: "first-production", label: "Première production écrite", hint: "Écrire ton premier texte", earned: (c) => c.productions >= 1 },
  { id: "unit-5", label: "Parcours : unité 5", hint: "Réussir le test de cinq unités", needsUnits: true, earned: (c) => c.unitsPassed >= 5 },
  {
    id: "path-finished",
    label: "Parcours débutant terminé",
    hint: "Réussir le test de toutes les unités",
    needsUnits: true,
    earned: (c) => c.unitsTotal > 0 && c.unitsPassed >= c.unitsTotal,
  },
];

export interface QuestRule {
  id: string;
  label: string;
  target: number;
  /** The count for the current week, from the week's counts. */
  of: (week: WeekCounts) => number;
}

/** What happened during the current ISO week, for one language. */
export interface WeekCounts {
  missions: number;
  words: number;
  reviews: number;
}

export const QUEST_RULES: readonly QuestRule[] = [
  { id: "missions", label: "Pratiquer 3 missions", target: 3, of: (w) => w.missions },
  { id: "words", label: "Sauver 10 mots", target: 10, of: (w) => w.words },
  { id: "reviews", label: "Réviser 20 mots", target: 20, of: (w) => w.reviews },
];

/** Activity kinds that count as immersion. */
export const IMMERSION_KINDS: readonly string[] = ["reading", "listening", "watching"];
