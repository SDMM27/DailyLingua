import { describe, expect, it, vi } from "vitest";
import { buildMockMission } from "@/lib/data/mock/mission";
import type { DailyLinguaRepository } from "@/lib/data/repository";
import { EMPTY_MISSION_PROGRESS, type Mission, type MissionProgress } from "@/lib/schemas/mission";
import type { Preferences } from "@/lib/schemas/preferences";
import { loadDayQuests, nextQuestAfter, nextSubjectHref } from "./day-quests";

const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];
const goal = (language: "ru" | "it", days = EVERY_DAY) => ({ language, level: "B2", weight: 20, days, topics: [], contentTypes: ["article", "video"] });
/** Wednesday, the third day of the week. */
const TODAY = "2026-10-14";
const mission = buildMockMission(TODAY);
const ru = mission.sessions.find((s) => s.language === "ru")!;

async function load(options: {
  goals?: ReturnType<typeof goal>[];
  mission?: Mission | null;
  progress?: Partial<MissionProgress>;
  week?: Record<string, string[]>;
  lessons?: object[];
  /** Subjects chosen; null when they cannot be read. */
  subjects?: object[] | null;
  demo?: boolean;
}) {
  const repo = {
    isDemo: options.demo ?? false,
    isGuest: false,
    canCreateLessons: true,
    getMission: async () => options.mission ?? null,
    getMissionProgress: async () => ({ ...EMPTY_MISSION_PROGRESS, ...options.progress }),
    getWeekDates: async () => options.week ?? {},
    listWeekTopics: async () => {
      if (options.subjects === null) throw new Error("no table");
      return options.subjects ?? [];
    },
    listVocabulary: async () => [],
    listVocabularyLists: async () => [],
    listCustomLessons: vi.fn(async () => options.lessons ?? []),
  } as unknown as DailyLinguaRepository;
  const goals = options.goals ?? [goal("ru"), goal("it")];
  return loadDayQuests(repo, { goals, timeZone: "Europe/Paris" } as unknown as Preferences, TODAY);
}
const twoDays = { ru: ["2026-10-12", "2026-10-13"] };

describe("the subject of the week", () => {
  const chosen = (language: string, topic: string | null, weekStart = "2026-10-12") => ({ language, topic, weekStart });
  const withTopics = [{ ...goal("ru"), topics: ["sport"] }, goal("it")] as unknown as ReturnType<typeof goal>[];

  it("is the one chosen, or one of the learner's domains", async () => {
    const [ru] = await load({ goals: withTopics, subjects: [chosen("ru", "cinéma"), chosen("ru", "histoire", "2026-10-05")] });
    expect(ru.subject).toEqual({ topic: "cinéma", last: "histoire", chosen: "cinéma", canChange: true });
    expect((await load({ goals: withTopics, subjects: [chosen("ru", null)] }))[0].subject).toMatchObject({ topic: "sport", chosen: null });
    expect((await load({ goals: withTopics }))[0].subject).toMatchObject({ topic: "sport", chosen: undefined, canChange: true });
  });

  it("is asked before the quests are written, the language being opened first, then the others", async () => {
    const quests = await load({});
    expect(nextSubjectHref(quests, "it")).toBe("/sujet?langue=it&pour=it");
    expect(nextSubjectHref(quests, "it", ["it"])).toBe("/sujet?langue=ru&pour=it");
    expect(nextSubjectHref(await load({ subjects: [chosen("ru", null)] }), "ru")).toBe("/sujet?langue=it&pour=ru");
    expect(nextSubjectHref(await load({ subjects: [chosen("ru", null), chosen("it", "sport")] }), "ru")).toBeUndefined();
    expect(nextSubjectHref(await load({ goals: [goal("ru"), goal("it", [1])] }), "ru", ["ru"])).toBeUndefined();
  });

  it("is never asked once the quests are written, in the demo, or when the choices cannot be read", async () => {
    for (const options of [{ mission }, { demo: true }, { subjects: null }]) {
      expect(nextSubjectHref(await load(options), "ru")).toBeUndefined();
    }
  });
});

describe("loadDayQuests", () => {
  it("follows each language on its own days", async () => {
    const [russian, italian] = await load({ week: { ru: ["2026-10-12"] } });
    expect([russian.act, italian.act]).toEqual(["listen", "watch"]);
  });

  it("is done once every step of the session is", async () => {
    const all = ru.activities.map((a) => a.id);
    expect((await load({ mission, progress: { completedActivityIds: all.slice(1) } }))[0]).toMatchObject({ started: true, done: false });
    expect((await load({ mission, progress: { completedActivityIds: all } }))[0].done).toBe(true);
  });

  it("puts the lesson of the day first, until its content is started, and keeps the day done afterwards", async () => {
    const finished = { language: "ru", finished: true, finishedAt: `${TODAY}T10:00:00Z` };
    expect((await load({ mission, week: twoDays }))[0]).toMatchObject({ act: "lesson", ownAct: { kind: "lesson", open: null }, done: false });
    expect((await load({ mission, week: twoDays, lessons: [finished] }))[0].done).toBe(true);
    const started = await load({ mission, week: twoDays, lessons: [finished], progress: { completedActivityIds: ["ru-read"] } });
    expect(started[0]).toMatchObject({ ownAct: null, done: true });
  });

  it("has nothing to do on a rest day", async () => {
    expect((await load({ goals: [goal("ru", [1])], mission }))[0]).toMatchObject({ worked: false, done: false, ownAct: null });
  });
});

describe("nextQuestAfter", () => {
  it("offers the other language left today", async () => {
    expect(nextQuestAfter(await load({ mission }), "ru")).toMatchObject({ href: "/mission?langue=it" });
  });

  it("never sends to a language the quests already written left out", async () => {
    const quests = await load({ mission: { ...mission, sessions: [ru] } });
    expect(quests[1]).toMatchObject({ session: null, leftOut: true });
    expect(nextQuestAfter(quests, "ru")).toBeUndefined();
    // Before they are written, it can still be prepared.
    expect(nextQuestAfter(await load({}), "ru")).toBeDefined();
  });

  it("goes through the path when the day is a lesson", async () => {
    expect(nextQuestAfter(await load({ mission, week: { it: twoDays.ru } }), "ru")?.href).toBe("/?langue=it");
  });
});
